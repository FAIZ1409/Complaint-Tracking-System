/**
 * CivicPulse — Database Seed
 * Run: npx ts-node prisma/seed.ts
 *
 * Seeds:
 *  - 1 admin user
 *  - 3 department officers (PWD, GCC, TANGEDCO)
 *  - 5 citizen users
 *  - 10 sample complaints across Chennai taluks
 */

import { PrismaClient, UserRole, Department, ComplaintCategory, ComplaintStatus, Priority } from '@prisma/client';

const prisma = new PrismaClient();

async function main(): Promise<void> {
  console.info('🌱  Seeding CivicPulse database...');

  // ── Admin user ──────────────────────────────────────────────────────────────
  const admin = await prisma.user.upsert({
    where: { mobile: '+919000000000' },
    update: {},
    create: {
      mobile: '+919000000000',
      name: 'CivicPulse Admin',
      email: 'admin@civicpulse.in',
      role: UserRole.ADMIN,
      isVerified: true,
      district: 'Chennai',
      taluk: 'Sholinganallur',
    },
  });
  console.info('  ✓ Admin:', admin.mobile);

  // ── Officers ────────────────────────────────────────────────────────────────
  const officerData = [
    {
      mobile: '+919100000001',
      name: 'Ravi Kumar',
      email: 'ravi.kumar@pwd.tn.gov.in',
      department: Department.PWD,
      employeeId: 'PWD-Z5-001',
      designation: 'Assistant Executive Engineer',
      zone: 'Zone 5',
      taluks: ['Sholinganallur', 'Tambaram'],
    },
    {
      mobile: '+919100000002',
      name: 'Priya Sundaram',
      email: 'priya.s@gcc.tn.gov.in',
      department: Department.GCC,
      employeeId: 'GCC-N3-022',
      designation: 'Sanitary Inspector',
      zone: 'North 3',
      taluks: ['Egmore-Nungambakkam', 'Perambur-Purasawalkam'],
    },
    {
      mobile: '+919100000003',
      name: 'Karthik Murugan',
      email: 'karthik.m@tangedco.tn.gov.in',
      department: Department.TANGEDCO,
      employeeId: 'TNGC-S2-045',
      designation: 'Junior Engineer',
      zone: 'South 2',
      taluks: ['Sholinganallur', 'Alandur'],
    },
  ];

  for (const o of officerData) {
    const user = await prisma.user.upsert({
      where: { mobile: o.mobile },
      update: {},
      create: {
        mobile: o.mobile,
        name: o.name,
        email: o.email,
        role: UserRole.OFFICER,
        isVerified: true,
        district: 'Chennai',
        taluk: o.taluks[0],
      },
    });

    await prisma.officerProfile.upsert({
      where: { userId: user.id },
      update: {},
      create: {
        userId: user.id,
        employeeId: o.employeeId,
        department: o.department,
        designation: o.designation,
        zone: o.zone,
        taluksManaged: o.taluks,
        wardsManaged: [],
      },
    });
    console.info(`  ✓ Officer: ${o.name} (${o.department})`);
  }

  // ── Citizens ────────────────────────────────────────────────────────────────
  const citizenMobiles = [
    '+919200000001',
    '+919200000002',
    '+919200000003',
    '+919200000004',
    '+919200000005',
  ];
  const citizens = await Promise.all(
    citizenMobiles.map((mobile, i) =>
      prisma.user.upsert({
        where: { mobile },
        update: {},
        create: {
          mobile,
          name: `Citizen ${i + 1}`,
          role: UserRole.CITIZEN,
          isVerified: true,
          district: 'Chennai',
          taluk: 'Sholinganallur',
        },
      }),
    ),
  );
  console.info('  ✓ Citizens:', citizens.length);

  // ── Sample complaints ────────────────────────────────────────────────────────
  const complaints = [
    {
      complaintNo: 'CP-2024-0001',
      title: 'Large pothole causing accidents near OMR–Perungudi junction',
      description:
        '40cm deep crater at the merge point. Three two-wheelers fell this week. School zone within 200m.',
      category: ComplaintCategory.ROADS,
      status: ComplaintStatus.IN_PROGRESS,
      priority: Priority.CRITICAL,
      department: Department.PWD,
      latitude: 12.9676,
      longitude: 80.2432,
      landmark: 'Near Tidel Park signal',
      ward: 'Ward 173',
      taluk: 'Sholinganallur',
      voteCount: 847,
      aiPriorityScore: 96,
      authorId: citizens[0].id,
    },
    {
      complaintNo: 'CP-2024-0002',
      title: 'Sewage overflow on Velachery main road for 3 days',
      description:
        'Blackwater flooding pavement and entering shops. Health hazard. GCC assigned field team.',
      category: ComplaintCategory.WATER,
      status: ComplaintStatus.ASSIGNED,
      priority: Priority.CRITICAL,
      department: Department.GCC,
      latitude: 12.9786,
      longitude: 80.2202,
      landmark: 'Near Velachery bus terminus',
      ward: 'Ward 155',
      taluk: 'Sholinganallur',
      voteCount: 612,
      aiPriorityScore: 88,
      authorId: citizens[1].id,
    },
    {
      complaintNo: 'CP-2024-0003',
      title: '5 streetlights non-functional on Sholinganallur–Medavakkam stretch',
      description: 'Dark stretch for 600m. Women commuters report feeling unsafe post 8 PM.',
      category: ComplaintCategory.STREET_LIGHT,
      status: ComplaintStatus.OPEN,
      priority: Priority.HIGH,
      department: Department.TANGEDCO,
      latitude: 12.9007,
      longitude: 80.2281,
      landmark: 'Near bus stop #47',
      ward: 'Ward 180',
      taluk: 'Sholinganallur',
      voteCount: 389,
      aiPriorityScore: 72,
      authorId: citizens[2].id,
    },
    {
      complaintNo: 'CP-2024-0004',
      title: 'No CCTV coverage on Pallikaranai marshland road after 7 PM',
      description: 'Isolated stretch frequently used by women cycling to work. Repeated harassment incidents.',
      category: ComplaintCategory.WOMEN_SAFETY,
      status: ComplaintStatus.OPEN,
      priority: Priority.HIGH,
      department: Department.POLICE,
      latitude: 12.9356,
      longitude: 80.2152,
      landmark: 'Pallikaranai marshland east road',
      ward: 'Ward 176',
      taluk: 'Sholinganallur',
      voteCount: 503,
      aiPriorityScore: 91,
      authorId: citizens[3].id,
    },
    {
      complaintNo: 'CP-2024-0005',
      title: 'Route 21B frequency too low — IT corridor workers stranded',
      description: 'Bus arrives every 45–60 minutes during peak hour. Thiruvanmiyur–Tambaram corridor.',
      category: ComplaintCategory.BUS_SERVICE,
      status: ComplaintStatus.OPEN,
      priority: Priority.MEDIUM,
      department: Department.MTC,
      latitude: 12.9832,
      longitude: 80.2590,
      landmark: 'Thiruvanmiyur bus stop',
      ward: 'Ward 198',
      taluk: 'Sholinganallur',
      voteCount: 271,
      aiPriorityScore: 61,
      authorId: citizens[4].id,
    },
  ];

  for (const c of complaints) {
    await prisma.complaint.upsert({
      where: { complaintNo: c.complaintNo },
      update: {},
      create: {
        ...c,
        district: 'Chennai',
        isAnonymous: false,
        slaDeadline: new Date(Date.now() + 72 * 60 * 60 * 1000),
        aiProcessedAt: new Date(),
      },
    });
    console.info(`  ✓ Complaint: ${c.complaintNo} — ${c.title.slice(0, 50)}...`);
  }

  // ── Ward stats ────────────────────────────────────────────────────────────
  const wardData = [
    { ward: 'Ward 173', taluk: 'Sholinganallur', openCount: 18, resolvedCount: 5, topCategory: ComplaintCategory.ROADS },
    { ward: 'Ward 176', taluk: 'Sholinganallur', openCount: 14, resolvedCount: 8, topCategory: ComplaintCategory.WOMEN_SAFETY },
    { ward: 'Ward 180', taluk: 'Sholinganallur', openCount: 12, resolvedCount: 11, topCategory: ComplaintCategory.STREET_LIGHT },
    { ward: 'Ward 155', taluk: 'Sholinganallur', openCount: 9, resolvedCount: 14, topCategory: ComplaintCategory.WATER },
    { ward: 'Ward 198', taluk: 'Sholinganallur', openCount: 7, resolvedCount: 9, topCategory: ComplaintCategory.BUS_SERVICE },
    { ward: 'Ward 181', taluk: 'Sholinganallur', openCount: 4, resolvedCount: 22, topCategory: ComplaintCategory.SANITATION },
  ];

  for (const w of wardData) {
    await prisma.wardStats.upsert({
      where: { ward_taluk: { ward: w.ward, taluk: w.taluk } },
      update: { ...w, computedAt: new Date() },
      create: { ...w, district: 'Chennai', avgResolutionHours: 36 },
    });
  }
  console.info('  ✓ Ward stats seeded:', wardData.length, 'wards');

  console.info('\n✅  Seed complete!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });