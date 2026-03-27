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
    const scan = await prisma.scan.findUnique({
      where: { id },
      include: {
        template: true,
        students: {
          orderBy: { pageNumber: 'asc' },
          include: {
            answers: { orderBy: { questionNumber: 'asc' } },
          },
        },
      },
    });
    if (!scan) return NextResponse.json({ error: 'Scan non trovato' }, { status: 404 });

    const students = scan?.students ?? [];
    const graded = students.filter((s: any) => s?.status === 'graded');
    const scores = graded.map((s: any) => s?.totalScore ?? 0);
    const stats = {
      totalStudents: students.length,
      graded: graded.length,
      needsReview: students.filter((s: any) => s?.status === 'needs_review').length,
      errors: students.filter((s: any) => s?.status === 'error').length,
      avgScore: scores.length > 0 ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0,
      minScore: scores.length > 0 ? Math.min(...scores) : 0,
      maxScore: scores.length > 0 ? Math.max(...scores) : 0,
      totalFlagged: students.reduce((sum: number, s: any) => sum + (s?.totalFlagged ?? 0), 0),
    };

    return NextResponse.json({ ...scan, stats });
  } catch (error: any) {
    console.error('Scan GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const id = parseInt(params?.id);
    if (isNaN(id)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });
    await prisma.scan.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Scan DELETE error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
