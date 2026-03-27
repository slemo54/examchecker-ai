export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const scanId = parseInt(params?.id);
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const sort = searchParams.get('sort') ?? 'pageNumber';
    const order = searchParams.get('order') ?? 'asc';

    const where: any = { scanId };
    if (status) where.status = status;

    const orderBy: any = {};
    if (sort === 'score') orderBy.totalScore = order;
    else if (sort === 'flagged') orderBy.totalFlagged = order;
    else if (sort === 'candidateNumber') orderBy.candidateNumber = order;
    else orderBy.pageNumber = order;

    const students = await prisma.student.findMany({
      where,
      orderBy,
      include: {
        answers: {
          where: { isFlagged: true },
          orderBy: { questionNumber: 'asc' },
        },
      },
    });

    return NextResponse.json(students);
  } catch (error: any) {
    console.error('Students GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
