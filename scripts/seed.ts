import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  const adminHash = await bcrypt.hash('admin123', 10);
  const testHash = await bcrypt.hash('johndoe123', 10);

  await prisma.user.upsert({
    where: { email: 'admin@examchecker.com' },
    update: {},
    create: {
      email: 'admin@examchecker.com',
      name: 'admin',
      password: adminHash,
      role: 'admin',
    },
  });

  await prisma.user.upsert({
    where: { email: 'john@doe.com' },
    update: {},
    create: {
      email: 'john@doe.com',
      name: 'John Doe',
      password: testHash,
      role: 'admin',
    },
  });

  // Create a default Vinitaly template
  await prisma.examTemplate.upsert({
    where: { examCode: 'VIA-2025-DEFAULT' },
    update: {},
    create: {
      name: 'Vinitaly International Academy - Default',
      examCode: 'VIA-2025-DEFAULT',
      totalQuestions: 100,
      optionsCount: 4,
      optionLabels: 'A,B,C,D',
      pagesCount: 2,
      questionsPerPage: JSON.stringify([45, 55]),
      candidateNumberType: 'handwritten',
      layoutDescription: 'Vinitaly International Academy answer sheet. Page 1: Answer Sheet n.1 with questions 1-45 in 3 columns (15 per column). Page 2: Answer Sheet n.2 with questions 46-100 in 3 columns (18/18/19). Each question has 4 bubbles labeled A, B, C, D. Candidate Number is a handwritten field at the top of page 1.',
    },
  });

  console.log('Seed completed successfully');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
