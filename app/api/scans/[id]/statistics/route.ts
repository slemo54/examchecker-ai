export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const scanId = parseInt(params?.id);
    const students = await prisma.student.findMany({
      where: { scanId },
      include: { answers: true },
    });

    const graded = students.filter((s: any) => s?.status === 'graded' || s?.status === 'needs_review');
    const scores = graded.map((s: any) => s?.totalScore ?? 0);
    const avgScore = scores.length > 0 ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0;
    const sortedScores = [...scores].sort((a, b) => a - b);
    const median = sortedScores.length > 0 ? sortedScores[Math.floor(sortedScores.length / 2)] : 0;

    // Score distribution
    const distribution: Record<string, number> = { '0-20': 0, '21-40': 0, '41-60': 0, '61-80': 0, '81-100': 0 };
    const maxScore = graded?.[0]?.maxScore ?? 100;
    scores.forEach((s: number) => {
      const pct = maxScore > 0 ? (s / maxScore) * 100 : 0;
      if (pct <= 20) distribution['0-20']++;
      else if (pct <= 40) distribution['21-40']++;
      else if (pct <= 60) distribution['41-60']++;
      else if (pct <= 80) distribution['61-80']++;
      else distribution['81-100']++;
    });

    // Per-question stats
    const allAnswers = graded.flatMap((s: any) => s?.answers ?? []);
    const questionMap: Record<number, { correct: number; wrong: number; blank: number; flagged: number; total: number }> = {};
    allAnswers.forEach((a: any) => {
      const qn = a?.questionNumber ?? 0;
      if (!questionMap[qn]) questionMap[qn] = { correct: 0, wrong: 0, blank: 0, flagged: 0, total: 0 };
      questionMap[qn].total++;
      if (a?.isFlagged) questionMap[qn].flagged++;
      else if (a?.isCorrect === true) questionMap[qn].correct++;
      else if (a?.isCorrect === false) questionMap[qn].wrong++;
      else if (!a?.detectedOption) questionMap[qn].blank++;
    });

    const perQuestion = Object.entries(questionMap)
      .sort(([a], [b]) => parseInt(a) - parseInt(b))
      .map(([qn, stats]) => ({
        questionNumber: parseInt(qn),
        correctRate: stats.total > 0 ? stats.correct / stats.total : 0,
        wrongRate: stats.total > 0 ? stats.wrong / stats.total : 0,
        blankRate: stats.total > 0 ? stats.blank / stats.total : 0,
        flaggedRate: stats.total > 0 ? stats.flagged / stats.total : 0,
      }));

    return NextResponse.json({
      totalStudents: students.length,
      avgScore: Math.round(avgScore * 10) / 10,
      medianScore: median,
      minScore: scores.length > 0 ? Math.min(...scores) : 0,
      maxScore: scores.length > 0 ? Math.max(...scores) : 0,
      scoreDistribution: distribution,
      perQuestionStats: perQuestion,
    });
  } catch (error: any) {
    console.error('Statistics error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
