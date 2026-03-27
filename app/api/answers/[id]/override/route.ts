export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const answerId = parseInt(params?.id);
    if (isNaN(answerId)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });

    const body = await req.json();
    const { manualOverride, reviewed } = body ?? {};

    const answer = await prisma.answer.findUnique({
      where: { id: answerId },
      include: { student: { include: { scan: { include: { template: { include: { answerKeys: true } } } } } } },
    });
    if (!answer) return NextResponse.json({ error: 'Risposta non trovata' }, { status: 404 });

    // Find correct option
    const answerKeys = answer?.student?.scan?.template?.answerKeys ?? [];
    const correctKey = answerKeys.find((k: any) => k?.questionNumber === answer?.questionNumber);
    const correctOption = correctKey?.correctOption ?? null;
    const isCorrect = correctOption && manualOverride ? manualOverride === correctOption : null;

    const updated = await prisma.answer.update({
      where: { id: answerId },
      data: {
        manualOverride: manualOverride ?? null,
        manuallyReviewed: reviewed ?? true,
        isCorrect,
      },
    });

    // Recalculate student score
    const studentId = answer.studentId;
    const allAnswers = await prisma.answer.findMany({ where: { studentId } });
    const totalScore = allAnswers.filter((a: any) => a?.isCorrect === true).length;
    const totalFlagged = allAnswers.filter((a: any) => a?.isFlagged && !a?.manuallyReviewed).length;
    const status = totalFlagged > 0 ? 'needs_review' : 'graded';

    await prisma.student.update({
      where: { id: studentId },
      data: { totalScore, totalFlagged, status },
    });

    return NextResponse.json(updated);
  } catch (error: any) {
    console.error('Override error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
