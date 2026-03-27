export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

// GET single student with full details
export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const studentId = parseInt(params?.id);
    if (isNaN(studentId)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });

    const student = await prisma.student.findUnique({
      where: { id: studentId },
      include: {
        answers: { orderBy: { questionNumber: 'asc' } },
        scan: { include: { template: { select: { name: true, totalQuestions: true, optionLabels: true } } } },
      },
    });

    if (!student) return NextResponse.json({ error: 'Studente non trovato' }, { status: 404 });
    return NextResponse.json(student);
  } catch (error: any) {
    console.error('Get student error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

// PATCH - update student details (name, candidate number)
export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const studentId = parseInt(params?.id);
    if (isNaN(studentId)) return NextResponse.json({ error: 'ID non valido' }, { status: 400 });

    const body = await req.json();
    const { firstName, lastName, candidateNumber } = body;

    const updateData: any = {};
    if (firstName !== undefined) updateData.firstName = firstName;
    if (lastName !== undefined) updateData.lastName = lastName;
    if (candidateNumber !== undefined) updateData.candidateNumber = candidateNumber;

    const student = await prisma.student.update({
      where: { id: studentId },
      data: updateData,
      include: {
        answers: { orderBy: { questionNumber: 'asc' } },
      },
    });

    return NextResponse.json(student);
  } catch (error: any) {
    console.error('Update student error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
