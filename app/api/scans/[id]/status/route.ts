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
    const scan = await prisma.scan.findUnique({ where: { id }, select: { id: true, status: true, totalPages: true, processedPages: true, errorMessage: true } });
    if (!scan) return NextResponse.json({ error: 'Not found' }, { status: 404 });
    const progress = (scan?.totalPages ?? 0) > 0 ? Math.round(((scan?.processedPages ?? 0) / (scan?.totalPages ?? 1)) * 100) : 0;
    return NextResponse.json({ ...scan, progressPercent: progress });
  } catch (error: any) {
    console.error('Status error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
