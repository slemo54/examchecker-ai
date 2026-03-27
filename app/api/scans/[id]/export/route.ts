export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getServerSession } from 'next-auth';
import { authOptions } from '@/lib/auth-options';
import { prisma } from '@/lib/prisma';

export async function GET(_req: Request, { params }: { params: { id: string } }) {
  try {
    const session = await getServerSession(authOptions);
    if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const scanId = parseInt(params?.id);
    const scan = await prisma.scan.findUnique({
      where: { id: scanId },
      include: {
        template: true,
        students: {
          orderBy: { candidateNumber: 'asc' },
          include: { answers: { orderBy: { questionNumber: 'asc' } } },
        },
      },
    });
    if (!scan) return NextResponse.json({ error: 'Not found' }, { status: 404 });

    const totalQ = scan?.template?.totalQuestions ?? 100;
    let csv = 'Candidato,Nome,Cognome,Pagine,Punteggio,Risposte,Segnalate,Stato';
    for (let i = 1; i <= totalQ; i++) csv += `,D${i}`;
    csv += '\n';

    for (const student of (scan?.students ?? [])) {
      const answersMap: Record<number, string> = {};
      (student?.answers ?? []).forEach((a: any) => {
        answersMap[a?.questionNumber] = a?.manualOverride ?? a?.detectedOption ?? '';
      });
      const pageNums = (() => { try { return JSON.parse(student?.pageNumbers ?? '[]'); } catch { return [student?.pageNumber]; } })();
      csv += `${student?.candidateNumber ?? 'N/A'},${student?.firstName ?? ''},${student?.lastName ?? ''},${pageNums.join('+')},${student?.totalScore ?? 0},${student?.totalAnswered ?? 0},${student?.totalFlagged ?? 0},${student?.status ?? ''}`;
      for (let i = 1; i <= totalQ; i++) csv += `,${answersMap[i] ?? ''}`;
      csv += '\n';
    }

    return new Response(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="risultati_scan_${scanId}.csv"`,
      },
    });
  } catch (error: any) {
    console.error('Export error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
