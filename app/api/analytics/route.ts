export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(req: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const templateId = searchParams.get('templateId');

    // Get all templates for the filter
    const templates = await prisma.examTemplate.findMany({
      select: { id: true, name: true, examCode: true, totalQuestions: true, optionsCount: true, optionLabels: true },
      orderBy: { name: 'asc' },
    });

    // Build student query
    const studentWhere: any = {
      status: { in: ['graded', 'needs_review'] },
    };
    if (templateId) {
      studentWhere.scan = { templateId: parseInt(templateId) };
    }

    const students = await prisma.student.findMany({
      where: studentWhere,
      include: {
        answers: true,
        scan: { include: { template: { select: { id: true, name: true, totalQuestions: true, optionLabels: true } } } },
      },
      orderBy: { id: 'asc' },
    });

    if (students.length === 0) {
      return NextResponse.json({
        templates,
        summary: null,
        scoreDistribution: [],
        percentileData: [],
        itemAnalysis: [],
        distractorAnalysis: [],
        crossExamComparison: [],
        topBottom: null,
        reliability: null,
      });
    }

    const maxScore = students[0]?.maxScore ?? 100;
    const scores = students.map(s => s.totalScore ?? 0);
    const sortedScores = [...scores].sort((a, b) => a - b);
    const n = sortedScores.length;

    // Summary stats
    const mean = scores.reduce((a, b) => a + b, 0) / n;
    const median = n % 2 === 0
      ? (sortedScores[n / 2 - 1] + sortedScores[n / 2]) / 2
      : sortedScores[Math.floor(n / 2)];
    const variance = scores.reduce((sum, s) => sum + Math.pow(s - mean, 2), 0) / n;
    const stdDev = Math.sqrt(variance);
    const min = sortedScores[0];
    const max = sortedScores[n - 1];

    // Score distribution (finer granularity: 10% buckets)
    const buckets = ['0-10', '11-20', '21-30', '31-40', '41-50', '51-60', '61-70', '71-80', '81-90', '91-100'];
    const scoreDistribution = buckets.map(b => ({ range: b, count: 0 }));
    scores.forEach(s => {
      const pct = maxScore > 0 ? (s / maxScore) * 100 : 0;
      const idx = Math.min(Math.floor(pct / 10), 9);
      if (pct === 0) scoreDistribution[0].count++;
      else scoreDistribution[idx].count++;
    });

    // Percentile data
    const percentileData = sortedScores.map((score, i) => ({
      score,
      percentile: Math.round(((i + 1) / n) * 100),
    }));
    // Sample at most 50 points for chart
    const step = Math.max(1, Math.floor(percentileData.length / 50));
    const sampledPercentile = percentileData.filter((_, i) => i % step === 0 || i === percentileData.length - 1);

    // === Item Analysis ===
    // Build per-question data including discrimination index
    const allAnswers = students.flatMap(s => s.answers ?? []);
    const questionNumbers = [...new Set(allAnswers.map(a => a.questionNumber))].sort((a, b) => a - b);

    // For discrimination: split students into top 27% and bottom 27%
    const cutoff = Math.max(1, Math.ceil(n * 0.27));
    const topStudentIds = new Set(
      [...students].sort((a, b) => (b.totalScore ?? 0) - (a.totalScore ?? 0)).slice(0, cutoff).map(s => s.id)
    );
    const bottomStudentIds = new Set(
      [...students].sort((a, b) => (a.totalScore ?? 0) - (b.totalScore ?? 0)).slice(0, cutoff).map(s => s.id)
    );

    // Get option labels from first template or default
    const templateInfo = templateId
      ? templates.find(t => t.id === parseInt(templateId))
      : students[0]?.scan?.template;
    const optionLabels = (templateInfo?.optionLabels ?? 'A,B,C,D').split(',').map(l => l.trim());

    const itemAnalysis: any[] = [];
    const distractorAnalysis: any[] = [];

    // Build answer key map (get correct answers from DB)
    const answerKeyWhere: any = {};
    if (templateId) {
      answerKeyWhere.templateId = parseInt(templateId);
    }
    const answerKeys = await prisma.answerKey.findMany({ where: answerKeyWhere });
    const correctAnswerMap: Record<string, Record<number, string>> = {};
    answerKeys.forEach(ak => {
      const tId = String(ak.templateId);
      if (!correctAnswerMap[tId]) correctAnswerMap[tId] = {};
      correctAnswerMap[tId][ak.questionNumber] = ak.correctOption;
    });

    questionNumbers.forEach(qn => {
      const qAnswers = allAnswers.filter(a => a.questionNumber === qn);
      const total = qAnswers.length;
      if (total === 0) return;

      const correct = qAnswers.filter(a => a.isCorrect === true).length;
      const wrong = qAnswers.filter(a => a.isCorrect === false && a.detectedOption).length;
      const blank = qAnswers.filter(a => !a.detectedOption && !a.isFlagged).length;
      const flagged = qAnswers.filter(a => a.isFlagged).length;

      // Difficulty = proportion correct (P)
      const difficulty = correct / total;

      // Discrimination = (top correct rate) - (bottom correct rate)
      const topAnswers = qAnswers.filter(a => topStudentIds.has(a.studentId));
      const bottomAnswers = qAnswers.filter(a => bottomStudentIds.has(a.studentId));
      const topCorrect = topAnswers.filter(a => a.isCorrect === true).length;
      const bottomCorrect = bottomAnswers.filter(a => a.isCorrect === true).length;
      const discrimination = topAnswers.length > 0 && bottomAnswers.length > 0
        ? (topCorrect / topAnswers.length) - (bottomCorrect / bottomAnswers.length)
        : 0;

      // Point-biserial correlation
      const correctScores = qAnswers.filter(a => a.isCorrect === true).map(a => {
        const st = students.find(s => s.id === a.studentId);
        return st?.totalScore ?? 0;
      });
      const incorrectScores = qAnswers.filter(a => a.isCorrect !== true).map(a => {
        const st = students.find(s => s.id === a.studentId);
        return st?.totalScore ?? 0;
      });
      const meanCorrect = correctScores.length > 0 ? correctScores.reduce((a, b) => a + b, 0) / correctScores.length : 0;
      const meanIncorrect = incorrectScores.length > 0 ? incorrectScores.reduce((a, b) => a + b, 0) / incorrectScores.length : 0;
      const p = correct / total;
      const q = 1 - p;
      const pointBiserial = stdDev > 0 && p > 0 && q > 0
        ? ((meanCorrect - meanIncorrect) / stdDev) * Math.sqrt(p * q)
        : 0;

      itemAnalysis.push({
        questionNumber: qn,
        difficulty: Math.round(difficulty * 1000) / 1000,
        discrimination: Math.round(discrimination * 1000) / 1000,
        pointBiserial: Math.round(pointBiserial * 1000) / 1000,
        correctRate: Math.round((correct / total) * 100),
        wrongRate: Math.round((wrong / total) * 100),
        blankRate: Math.round((blank / total) * 100),
        flaggedRate: Math.round((flagged / total) * 100),
        total,
      });

      // Distractor analysis: count per option
      const optionCounts: Record<string, number> = {};
      optionLabels.forEach(l => { optionCounts[l] = 0; });
      optionCounts['blank'] = 0;
      qAnswers.forEach(a => {
        const opt = a.manualOverride ?? a.detectedOption;
        if (opt && optionCounts[opt] !== undefined) optionCounts[opt]++;
        else if (!opt) optionCounts['blank']++;
      });

      // Find correct option for this question
      let correctOption = '';
      for (const tId of Object.keys(correctAnswerMap)) {
        if (correctAnswerMap[tId][qn]) {
          correctOption = correctAnswerMap[tId][qn];
          break;
        }
      }

      distractorAnalysis.push({
        questionNumber: qn,
        correctOption,
        optionCounts,
        total,
      });
    });

    // === Cross-exam comparison ===
    const examGroups: Record<number, { name: string; scores: number[]; maxScore: number; count: number }> = {};
    students.forEach(s => {
      const tId = s.scan?.template?.id;
      if (!tId) return;
      if (!examGroups[tId]) {
        examGroups[tId] = { name: s.scan?.template?.name ?? '', scores: [], maxScore: s.maxScore ?? 100, count: 0 };
      }
      examGroups[tId].scores.push(s.totalScore ?? 0);
      examGroups[tId].count++;
    });
    const crossExamComparison = Object.entries(examGroups).map(([id, g]) => {
      const avg = g.scores.reduce((a, b) => a + b, 0) / g.scores.length;
      const sorted = [...g.scores].sort((a, b) => a - b);
      const med = sorted.length % 2 === 0
        ? (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
        : sorted[Math.floor(sorted.length / 2)];
      const sd = Math.sqrt(g.scores.reduce((sum, s) => sum + Math.pow(s - avg, 2), 0) / g.scores.length);
      return {
        templateId: parseInt(id),
        name: g.name,
        count: g.count,
        avgScore: Math.round(avg * 10) / 10,
        medianScore: Math.round(med * 10) / 10,
        stdDev: Math.round(sd * 10) / 10,
        minScore: sorted[0],
        maxScore: sorted[sorted.length - 1],
        avgPercent: Math.round((avg / g.maxScore) * 100),
        passRate: Math.round((g.scores.filter(s => (s / g.maxScore) >= 0.6).length / g.scores.length) * 100),
      };
    });

    // === Top/Bottom comparison ===
    const top5 = [...students].sort((a, b) => (b.totalScore ?? 0) - (a.totalScore ?? 0)).slice(0, 5).map(s => ({
      candidateNumber: s.candidateNumber ?? `Pagina ${s.pageNumber}`,
      score: s.totalScore ?? 0,
      maxScore: s.maxScore ?? 100,
      percent: s.maxScore ? Math.round(((s.totalScore ?? 0) / s.maxScore) * 100) : 0,
      answered: s.totalAnswered ?? 0,
      flagged: s.totalFlagged ?? 0,
    }));
    const bottom5 = [...students].sort((a, b) => (a.totalScore ?? 0) - (b.totalScore ?? 0)).slice(0, 5).map(s => ({
      candidateNumber: s.candidateNumber ?? `Pagina ${s.pageNumber}`,
      score: s.totalScore ?? 0,
      maxScore: s.maxScore ?? 100,
      percent: s.maxScore ? Math.round(((s.totalScore ?? 0) / s.maxScore) * 100) : 0,
      answered: s.totalAnswered ?? 0,
      flagged: s.totalFlagged ?? 0,
    }));

    // === Reliability (KR-20) ===
    // KR-20 = (k / (k-1)) * (1 - (sum(p*q) / variance_of_total_scores))
    const k = questionNumbers.length;
    let sumPQ = 0;
    questionNumbers.forEach(qn => {
      const qAnswers = allAnswers.filter(a => a.questionNumber === qn);
      const p2 = qAnswers.length > 0 ? qAnswers.filter(a => a.isCorrect === true).length / qAnswers.length : 0;
      sumPQ += p2 * (1 - p2);
    });
    const kr20 = k > 1 && variance > 0
      ? (k / (k - 1)) * (1 - sumPQ / variance)
      : 0;

    return NextResponse.json({
      templates,
      summary: {
        totalStudents: n,
        mean: Math.round(mean * 10) / 10,
        median: Math.round(median * 10) / 10,
        stdDev: Math.round(stdDev * 10) / 10,
        min,
        max,
        maxPossible: maxScore,
        meanPercent: Math.round((mean / maxScore) * 100),
        passRate: Math.round((scores.filter(s => (s / maxScore) >= 0.6).length / n) * 100),
      },
      scoreDistribution,
      percentileData: sampledPercentile,
      itemAnalysis,
      distractorAnalysis,
      crossExamComparison,
      topBottom: { top: top5, bottom: bottom5 },
      reliability: {
        kr20: Math.round(kr20 * 1000) / 1000,
        k,
        interpretation: kr20 >= 0.9 ? 'Eccellente' : kr20 >= 0.8 ? 'Buona' : kr20 >= 0.7 ? 'Accettabile' : kr20 >= 0.6 ? 'Discutibile' : 'Scarsa',
      },
    });
  } catch (error: any) {
    console.error('Analytics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
