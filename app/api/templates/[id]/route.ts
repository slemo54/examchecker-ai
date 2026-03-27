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
    if (isNaN(id)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });
    const template = await prisma.examTemplate.findUnique({
      where: { id },
      include: { answerKeys: { orderBy: { questionNumber: 'asc' } }, _count: { select: { scans: true } } },
    });
    if (!template) return NextResponse.json({ error: 'Template non trovato' }, { status: 404 });
    return NextResponse.json(template);
  } catch (error: any) {
    console.error('Template GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = parseInt(params?.id);
    if (isNaN(id)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });
    const body = await req.json();
    const template = await prisma.examTemplate.update({
      where: { id },
      data: {
        name: body?.name,
        totalQuestions: body?.totalQuestions,
        optionsCount: body?.optionsCount,
        optionLabels: body?.optionLabels,
        pagesCount: body?.pagesCount,
        questionsPerPage: body?.questionsPerPage,
        layoutDescription: body?.layoutDescription,
        candidateNumberType: body?.candidateNumberType,
      },
    });
    return NextResponse.json(template);
  } catch (error: any) {
    console.error('Template PUT error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = parseInt(params?.id);
    if (isNaN(id)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });
    await prisma.examTemplate.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Template DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
