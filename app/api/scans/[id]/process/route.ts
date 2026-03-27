export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';
import { getFileBuffer } from '@/lib/s3';
import { PDFDocument } from 'pdf-lib';

const MARKED_THRESHOLD = 70;
const EMPTY_THRESHOLD = 20;

interface PageResult {
  page_number: number;
  candidate_number: string | null;
  candidate_number_confidence: number;
  questions: Array<{
    question_number: number;
    bubbles: Record<string, number>;
  }>;
}

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

async function analyzePageWithLLM(
  pdfBase64: string,
  pageNum: number,
  totalPages: number,
  template: any
): Promise<PageResult> {
  const optionLabels = template?.optionLabels?.split(',')?.map((s: string) => s?.trim()) ?? ['A', 'B', 'C', 'D'];
  const questionsPerPage = template?.questionsPerPage ? JSON.parse(template.questionsPerPage) : null;
  let questionsOnThisPage = '';
  if (questionsPerPage && questionsPerPage[pageNum - 1] != null) {
    let start = 1;
    for (let i = 0; i < pageNum - 1; i++) {
      start += questionsPerPage[i] ?? 0;
    }
    const count = questionsPerPage[pageNum - 1] ?? 0;
    questionsOnThisPage = `This is page ${pageNum} of ${totalPages}. It contains questions ${start} to ${start + count - 1}.`;
  }

  const prompt = `You are a precise OMR (Optical Mark Recognition) system. Analyze this scanned exam answer sheet page.

Template info:
- Exam: ${template?.name ?? 'Unknown'}
- Total questions in exam: ${template?.totalQuestions ?? 100}
- Options per question: ${optionLabels.join(', ')}
- ${template?.layoutDescription ?? 'Standard answer sheet with bubbles'}
${questionsOnThisPage}

INSTRUCTIONS:
1. Read the Candidate Number from the designated field (usually handwritten at the top)
2. For EACH question on this page, analyze every bubble (${optionLabels.join('/')}) and estimate its fill percentage (0-100):
   - A completely filled/darkened bubble: 75-95%
   - An empty/blank bubble: 0-15%
   - A partially filled, lightly marked, or erased bubble: 20-60%
3. Be precise - examine each bubble carefully

Respond ONLY with valid JSON (no markdown, no code blocks):
{
  "page_number": ${pageNum},
  "candidate_number": "<number or null if unreadable>",
  "candidate_number_confidence": <0.0-1.0>,
  "questions": [
    {
      "question_number": <number>,
      "bubbles": {${optionLabels.map((l: string) => `"${l}": <0-100>`).join(', ')}}
    }
  ]
}`;

  const model = genAI.getGenerativeModel({ 
    model: "gemini-1.5-pro",
    generationConfig: { responseMimeType: "application/json" }
  });

  const result = await model.generateContent([
    {
      inlineData: {
        data: pdfBase64,
        mimeType: "application/pdf"
      }
    },
    { text: prompt }
  ]);

  const response = await result.response;
  const content = response.text();
  
  let parsed: PageResult;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error(`Failed to parse LLM response: ${content?.substring(0, 200)}`);
  }
  parsed.page_number = pageNum;
  return parsed;
}

function classifyAnswers(pageResult: PageResult, answerKeyMap: Record<number, string>, optionLabels: string[]) {
  const answers: any[] = [];
  const questions = pageResult?.questions ?? [];

  for (const q of questions) {
    const qNum = q?.question_number;
    const bubbles = q?.bubbles ?? {};
    const fillPercentages: Record<string, number> = {};
    const marked: string[] = [];
    const uncertain: string[] = [];

    for (const opt of optionLabels) {
      const fill = bubbles[opt] ?? 0;
      fillPercentages[opt] = fill;
      if (fill > MARKED_THRESHOLD) marked.push(opt);
      else if (fill >= EMPTY_THRESHOLD) uncertain.push(opt);
    }

    let detectedOption: string | null = null;
    let confidence = 1.0;
    let isFlagged = false;
    let flagReason: string | null = null;

    if (marked.length === 1 && uncertain.length === 0) {
      detectedOption = marked[0];
      confidence = (fillPercentages[marked[0]] ?? 0) / 100;
    } else if (marked.length === 0 && uncertain.length === 0) {
      detectedOption = null;
      confidence = 1.0;
    } else if (marked.length >= 2) {
      const sorted = marked.sort((a, b) => (fillPercentages[b] ?? 0) - (fillPercentages[a] ?? 0));
      detectedOption = sorted[0];
      confidence = 0.3;
      isFlagged = true;
      flagReason = 'multiple_marks';
    } else if (marked.length === 1 && uncertain.length >= 1) {
      detectedOption = marked[0];
      confidence = 0.6;
      isFlagged = true;
      flagReason = 'erasure_detected';
    } else if (marked.length === 0 && uncertain.length >= 1) {
      const sorted = uncertain.sort((a, b) => (fillPercentages[b] ?? 0) - (fillPercentages[a] ?? 0));
      detectedOption = sorted[0];
      confidence = 0.2;
      isFlagged = true;
      flagReason = 'low_confidence';
    }

    const correctOption = answerKeyMap[qNum] ?? null;
    const isCorrect = isFlagged ? null : (correctOption ? (detectedOption === correctOption) : null);

    answers.push({
      questionNumber: qNum,
      detectedOption,
      fillPercentages: JSON.stringify(fillPercentages),
      confidence,
      isCorrect,
      isFlagged,
      flagReason,
    });
  }

  return answers;
}

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const scanId = parseInt(params?.id);
    if (isNaN(scanId)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });

    const scan = await prisma.scan.findUnique({
      where: { id: scanId },
      include: {
        template: {
          include: { answerKeys: true },
        },
      },
    });

    if (!scan) return NextResponse.json({ error: 'Scan non trovato' }, { status: 404 });
    if (scan.status === 'processing') return NextResponse.json({ error: 'Elaborazione gi\u00e0 in corso' }, { status: 409 });

    const template = scan?.template;
    if (!template) return NextResponse.json({ error: 'Template non trovato' }, { status: 404 });

    // Build answer key map
    const answerKeyMap: Record<number, string> = {};
    (template?.answerKeys ?? []).forEach((k: any) => {
      answerKeyMap[k?.questionNumber] = k?.correctOption;
    });

    const optionLabels = template?.optionLabels?.split(',')?.map((s: string) => s?.trim()) ?? ['A', 'B', 'C', 'D'];

    // Get PDF from cloud storage
    let pdfBuffer: Buffer;
    try {
      if (!scan?.cloudStoragePath) {
        throw new Error('File non trovato nel cloud storage');
      }
      pdfBuffer = await getFileBuffer(scan.cloudStoragePath);
    } catch (err: any) {
      await prisma.scan.update({ where: { id: scanId }, data: { status: 'error', errorMessage: `File error: ${err?.message}` } });
      return NextResponse.json({ error: `File non accessibile: ${err?.message}` }, { status: 500 });
    }

    // Split PDF into individual pages
    let pageBuffers: Buffer[] = [];
    try {
      const pdfDoc = await PDFDocument.load(pdfBuffer);
      const totalPages = pdfDoc.getPageCount();

      await prisma.scan.update({
        where: { id: scanId },
        data: { status: 'processing', totalPages, processedPages: 0 },
      });

      for (let i = 0; i < totalPages; i++) {
        const singlePageDoc = await PDFDocument.create();
        const [copiedPage] = await singlePageDoc.copyPages(pdfDoc, [i]);
        singlePageDoc.addPage(copiedPage);
        const bytes = await singlePageDoc.save();
        pageBuffers.push(Buffer.from(bytes));
      }
    } catch (err: any) {
      await prisma.scan.update({ where: { id: scanId }, data: { status: 'error', errorMessage: `PDF error: ${err?.message}` } });
      return NextResponse.json({ error: `PDF non valido: ${err?.message}` }, { status: 422 });
    }

    const totalPages = pageBuffers.length;
    const pagesPerStudent = template?.pagesCount ?? 1;

    // Process all pages first, collecting results
    interface ProcessedPage {
      pageNum: number;
      result: PageResult;
      answers: any[];
      error?: string;
    }
    const processedPages: ProcessedPage[] = [];

    for (let pageIdx = 0; pageIdx < totalPages; pageIdx++) {
      const pageNum = pageIdx + 1;
      try {
        const pageBase64 = pageBuffers[pageIdx].toString('base64');
        const pageResult = await analyzePageWithLLM(pageBase64, pageNum, totalPages, template);
        const classifiedAnswers = classifyAnswers(pageResult, answerKeyMap, optionLabels);
        processedPages.push({ pageNum, result: pageResult, answers: classifiedAnswers });
      } catch (pageErr: any) {
        console.error(`Error processing page ${pageNum}:`, pageErr);
        processedPages.push({
          pageNum,
          result: { page_number: pageNum, candidate_number: null, candidate_number_confidence: 0, questions: [] },
          answers: [],
          error: pageErr?.message,
        });
      }
      await prisma.scan.update({
        where: { id: scanId },
        data: { processedPages: pageNum },
      });
    }

    // Group pages into students
    // Strategy: if template has multiple pages, group consecutive pages
    // Also try to match by candidate_number
    interface StudentGroup {
      pages: ProcessedPage[];
      candidateNumber: string | null;
      candidateNumberConfidence: number;
    }
    const studentGroups: StudentGroup[] = [];

    if (pagesPerStudent > 1) {
      // Multi-page template: group by candidate number first, then by consecutive pages
      const unassigned = [...processedPages];
      
      // Pass 1: Group by matching candidate numbers
      const candidateMap = new Map<string, ProcessedPage[]>();
      const noCandidatePages: ProcessedPage[] = [];
      
      for (const pp of unassigned) {
        const cn = pp.result.candidate_number?.trim();
        if (cn) {
          if (!candidateMap.has(cn)) candidateMap.set(cn, []);
          candidateMap.get(cn)!.push(pp);
        } else {
          noCandidatePages.push(pp);
        }
      }

      // Create groups from candidate matches
      for (const [cn, pages] of candidateMap) {
        // Sort by page number
        pages.sort((a, b) => a.pageNum - b.pageNum);
        // Split into chunks of pagesPerStudent
        for (let i = 0; i < pages.length; i += pagesPerStudent) {
          const chunk = pages.slice(i, i + pagesPerStudent);
          const bestConf = Math.max(...chunk.map(p => p.result.candidate_number_confidence ?? 0));
          studentGroups.push({
            pages: chunk,
            candidateNumber: cn,
            candidateNumberConfidence: bestConf,
          });
        }
      }

      // Pass 2: Group remaining pages without candidate number by consecutive order
      if (noCandidatePages.length > 0) {
        noCandidatePages.sort((a, b) => a.pageNum - b.pageNum);
        for (let i = 0; i < noCandidatePages.length; i += pagesPerStudent) {
          const chunk = noCandidatePages.slice(i, i + pagesPerStudent);
          studentGroups.push({
            pages: chunk,
            candidateNumber: null,
            candidateNumberConfidence: 0,
          });
        }
      }
    } else {
      // Single-page template: one student per page
      for (const pp of processedPages) {
        studentGroups.push({
          pages: [pp],
          candidateNumber: pp.result.candidate_number ?? null,
          candidateNumberConfidence: pp.result.candidate_number_confidence ?? 0,
        });
      }
    }

    // Create student records from groups
    for (const group of studentGroups) {
      const allAnswers = group.pages.flatMap(p => p.answers);
      const hasError = group.pages.some(p => p.error);
      const pageNums = group.pages.map(p => p.pageNum);

      if (hasError && allAnswers.length === 0) {
        await prisma.student.create({
          data: {
            scanId,
            pageNumber: pageNums[0],
            pageNumbers: JSON.stringify(pageNums),
            candidateNumber: group.candidateNumber,
            candidateNumberConfidence: group.candidateNumberConfidence,
            status: 'error',
            totalScore: 0,
            totalAnswered: 0,
            totalFlagged: 0,
          },
        });
        continue;
      }

      const totalScore = allAnswers.filter((a: any) => a?.isCorrect === true).length;
      const totalAnswered = allAnswers.filter((a: any) => a?.detectedOption != null).length;
      const totalFlagged = allAnswers.filter((a: any) => a?.isFlagged).length;
      const hasFlags = totalFlagged > 0 || group.candidateNumberConfidence < 0.5;

      const student = await prisma.student.create({
        data: {
          scanId,
          pageNumber: pageNums[0],
          pageNumbers: JSON.stringify(pageNums),
          candidateNumber: group.candidateNumber,
          candidateNumberConfidence: group.candidateNumberConfidence,
          totalScore,
          totalAnswered,
          totalFlagged,
          maxScore: template?.totalQuestions ?? 100,
          status: hasError ? 'needs_review' : (hasFlags ? 'needs_review' : 'graded'),
        },
      });

      if (allAnswers.length > 0) {
        await prisma.answer.createMany({
          data: allAnswers.map((a: any) => ({
            studentId: student.id,
            questionNumber: a?.questionNumber,
            detectedOption: a?.detectedOption,
            fillPercentages: a?.fillPercentages,
            confidence: a?.confidence,
            isCorrect: a?.isCorrect,
            isFlagged: a?.isFlagged ?? false,
            flagReason: a?.flagReason,
          })),
        });
      }
    }

    await prisma.scan.update({
      where: { id: scanId },
      data: { status: 'completed' },
    });

    return NextResponse.json({
      success: true,
      message: `Elaborate ${totalPages} pagine, ${studentGroups.length} studenti identificati`,
    });
  } catch (error: any) {
    console.error('Process error:', error);
    try {
      const scanId = parseInt(params?.id);
      if (!isNaN(scanId)) {
        await prisma.scan.update({
          where: { id: scanId },
          data: { status: 'error', errorMessage: error?.message ?? 'Unknown error' },
        });
      }
    } catch {}
    return NextResponse.json({ error: error?.message ?? 'Processing failed' }, { status: 500 });
  }
}
