export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const templates = await prisma.examTemplate.findMany({
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { answerKeys: true, scans: true } } },
    });
    return NextResponse.json(templates);
  } catch (error: any) {
    console.error('Templates GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const { name, examCode, totalQuestions, optionsCount, optionLabels, pagesCount, questionsPerPage, layoutDescription, candidateNumberType } = body ?? {};
    if (!name || !examCode) {
      return NextResponse.json({ error: 'Nome e codice esame richiesti' }, { status: 400 });
    }
    const existing = await prisma.examTemplate.findUnique({ where: { examCode } });
    if (existing) {
      return NextResponse.json({ error: 'Codice esame già esistente' }, { status: 409 });
    }
    const template = await prisma.examTemplate.create({
      data: {
        name,
        examCode,
        totalQuestions: totalQuestions ?? 100,
        optionsCount: optionsCount ?? 4,
        optionLabels: optionLabels ?? 'A,B,C,D',
        pagesCount: pagesCount ?? 2,
        questionsPerPage: questionsPerPage ?? null,
        layoutDescription: layoutDescription ?? null,
        candidateNumberType: candidateNumberType ?? 'handwritten',
      },
    });
    return NextResponse.json(template, { status: 201 });
  } catch (error: any) {
    console.error('Templates POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
