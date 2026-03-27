export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';
import { getFileBuffer } from '@/lib/s3';
import { PDFDocument } from 'pdf-lib';

import { GoogleGenerativeAI } from '@google/generative-ai';

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

export async function POST(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const answerId = parseInt(params?.id);
    const answer = await prisma.answer.findUnique({
      where: { id: answerId },
      include: {
        student: {
          include: {
            scan: { include: { template: true } },
          },
        },
      },
    });

    if (!answer) return NextResponse.json({ error: 'Answer not found' }, { status: 404 });

    const scan = answer?.student?.scan;
    const template = scan?.template;
    if (!scan?.cloudStoragePath) {
      return NextResponse.json({ error: 'PDF non disponibile' }, { status: 400 });
    }

    // Get the specific page from the PDF
    const pdfBuffer = await getFileBuffer(scan.cloudStoragePath);
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pageIdx = (answer?.student?.pageNumber ?? 1) - 1;
    const singlePageDoc = await PDFDocument.create();
    const [copiedPage] = await singlePageDoc.copyPages(pdfDoc, [pageIdx]);
    singlePageDoc.addPage(copiedPage);
    const pageBytes = await singlePageDoc.save();
    const pageBase64 = Buffer.from(pageBytes).toString('base64');

    const optionLabels = template?.optionLabels?.split(',')?.map((s: string) => s?.trim()) ?? ['A', 'B', 'C', 'D'];
    const fillPercentages = answer?.fillPercentages ? JSON.parse(answer.fillPercentages) : {};

    const prompt = `You are an expert OMR verifier. Look at this exam answer sheet page and specifically analyze question ${answer.questionNumber}.

Current OMR reading for question ${answer.questionNumber}:
${optionLabels.map((opt: string) => `- Bubble ${opt}: ${fillPercentages[opt] ?? 0}% fill`).join('\n')}
Detected answer: ${answer.detectedOption ?? 'None'}
Flag reason: ${answer.flagReason ?? 'None'}

Please carefully examine question ${answer.questionNumber} on this page and determine:
1. Which bubble (${optionLabels.join('/')}) is truly filled/selected by the student?
2. Are there signs of erasure or multiple marks?
3. What is your confidence level?

Respond with JSON only (no markdown):
{"suggested_option": "<${optionLabels.join('/')} or null>", "confidence": <0.0-1.0>, "reasoning": "<brief explanation>"}`;

    const model = genAI.getGenerativeModel({ 
      model: "gemini-1.5-pro",
      generationConfig: { responseMimeType: "application/json" }
    });

    const result = await model.generateContent([
      {
        inlineData: {
          data: pageBase64,
          mimeType: "application/pdf"
        }
      },
      { text: prompt }
    ]);

    const aiResponse = await result.response;
    const content = aiResponse.text();
    
    let parsed: any;
    try {
      parsed = JSON.parse(content);
    } catch {
      throw new Error('Failed to parse AI response');
    }

    // Save AI suggestion
    await prisma.answer.update({
      where: { id: answerId },
      data: { aiSuggestion: parsed?.suggested_option ?? null },
    });

    return NextResponse.json({
      suggestedOption: parsed?.suggested_option ?? null,
      confidence: parsed?.confidence ?? 0,
      reasoning: parsed?.reasoning ?? '',
    });
  } catch (error: any) {
    console.error('AI verify error:', error);
    return NextResponse.json({ error: error?.message ?? 'AI verification failed' }, { status: 500 });
  }
}
