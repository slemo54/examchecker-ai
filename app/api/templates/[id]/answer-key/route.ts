export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = parseInt(params?.id);
    const keys = await prisma.answerKey.findMany({
      where: { templateId: id },
      orderBy: { questionNumber: 'asc' },
    });
    const answers: Record<string, string> = {};
    keys.forEach((k: any) => { answers[String(k?.questionNumber)] = k?.correctOption ?? ''; });
    return NextResponse.json({ templateId: id, answers });
  } catch (error: any) {
    console.error('Answer key GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = parseInt(params?.id);
    const body = await req.json();
    const answers = body?.answers ?? {};
    const template = await prisma.examTemplate.findUnique({ where: { id } });
    if (!template) return NextResponse.json({ error: 'Template non trovato' }, { status: 404 });

    // Delete existing and insert new
    await prisma.answerKey.deleteMany({ where: { templateId: id } });
    const data = Object.entries(answers)
      .filter(([_, v]) => v && (v as string).trim() !== '')
      .map(([qNum, option]) => ({
        templateId: id,
        questionNumber: parseInt(qNum),
        correctOption: (option as string).toUpperCase(),
      }));
    if (data.length > 0) {
      await prisma.answerKey.createMany({ data });
    }
    return NextResponse.json({ templateId: id, totalAnswers: data.length });
  } catch (error: any) {
    console.error('Answer key PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
