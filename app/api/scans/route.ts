export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const templateId = searchParams.get('templateId');
    const where: any = {};
    if (status) where.status = status;
    if (templateId) where.templateId = parseInt(templateId);
    const scans = await prisma.scan.findMany({
      where,
      orderBy: { uploadedAt: 'desc' },
      include: {
        template: { select: { name: true, examCode: true, totalQuestions: true } },
        _count: { select: { students: true } },
      },
    });
    return NextResponse.json(scans);
  } catch (error: any) {
    console.error('Scans GET error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const body = await request.json();
    const { templateId, fileName, cloudStoragePath, isPublic, totalPages } = body ?? {};
    if (!templateId || !fileName) {
      return NextResponse.json({ error: 'templateId and fileName required' }, { status: 400 });
    }
    const scan = await prisma.scan.create({
      data: {
        templateId: parseInt(templateId),
        fileName,
        cloudStoragePath: cloudStoragePath ?? null,
        isPublic: isPublic ?? false,
        totalPages: totalPages ?? 0,
        status: 'uploaded',
      },
    });
    return NextResponse.json(scan, { status: 201 });
  } catch (error: any) {
    console.error('Scans POST error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
