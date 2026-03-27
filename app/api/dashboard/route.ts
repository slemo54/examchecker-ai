export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const [totalScans, totalStudents, totalTemplates, needsReview] = await Promise.all([
      prisma.scan.count(),
      prisma.student.count(),
      prisma.examTemplate.count(),
      prisma.student.count({ where: { status: 'needs_review' } }),
    ]);

    const recentScans = await prisma.scan.findMany({
      take: 10,
      orderBy: { uploadedAt: 'desc' },
      include: { template: { select: { name: true } } },
    });

    const templates = await prisma.examTemplate.findMany({
      include: {
        scans: {
          include: {
            students: { select: { totalScore: true, status: true, maxScore: true } },
          },
        },
      },
    });

    const examStats = templates.map((t: any) => {
      const allStudents = t?.scans?.flatMap((s: any) => s?.students ?? []) ?? [];
      const graded = allStudents.filter((s: any) => s?.status === 'graded');
      const scores = graded.map((s: any) => s?.totalScore ?? 0).filter((v: any) => v != null);
      return {
        templateName: t?.name ?? 'N/A',
        studentCount: allStudents?.length ?? 0,
        gradedCount: graded?.length ?? 0,
        reviewCount: allStudents.filter((s: any) => s?.status === 'needs_review')?.length ?? 0,
        errorCount: allStudents.filter((s: any) => s?.status === 'error')?.length ?? 0,
        avgScore: scores.length > 0 ? scores.reduce((a: number, b: number) => a + b, 0) / scores.length : 0,
      };
    });

    return NextResponse.json({
      totalScans,
      totalStudents,
      totalTemplates,
      needsReview,
      recentScans: recentScans.map((s: any) => ({
        id: s?.id,
        fileName: s?.fileName ?? 'N/A',
        templateName: s?.template?.name ?? 'N/A',
        totalPages: s?.totalPages ?? 0,
        status: s?.status ?? 'uploaded',
        uploadedAt: s?.uploadedAt,
      })),
      examStats,
    });
  } catch (error: any) {
    console.error('Dashboard error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
