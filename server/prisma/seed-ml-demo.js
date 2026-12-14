import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const STUDENT_HASHED_PASSWORD =
  '7576d82f85287d8bb54f540983e81b9149e1bad0953965abb285fe7727e18b7087f0cb98a0471006ac851d41076e94acfbae23d0d7b353736a518d2cc7b7bac3.a9ee034e6d8e4d864cedb2d5ee2e8c8b';

async function main() {
  const teacher = await prisma.teacher.findFirst();
  if (!teacher) {
    throw new Error('Chưa có tài khoản Teacher nào trong DB. Hãy tạo ít nhất 1 giáo viên trước.');
  }

  const now = new Date();
  const startDate = new Date(now.getTime() - 84 * 24 * 60 * 60 * 1000); // Lùi 12 tuần
  startDate.setHours(8, 0, 0, 0);

  // 1. Tạo hoặc cập nhật lớp học thử nghiệm 12 tuần
  const demoClass = await prisma.class.upsert({
    where: { classId: 'ML_TEST_12W' },
    update: { homeroomTeacherId: teacher.teacherId, startDate },
    create: {
      classId: 'ML_TEST_12W',
      className: 'Lớp Kiểm Thử Dự Đoán 12 Tuần',
      grade: 'K18',
      status: 'ACTIVE',
      startDate,
      homeroomTeacherId: teacher.teacherId
    }
  });

  // Dọn sạch lịch học, điểm danh, bài đăng và lượt click cũ của lớp ML_TEST_12W để tránh trùng lặp
  await prisma.postClick.deleteMany({ where: { post: { classId: demoClass.classId } } });
  await prisma.post.deleteMany({ where: { classId: demoClass.classId } });
  await prisma.attendanceRecord.deleteMany({ where: { schedule: { classId: demoClass.classId } } });
  await prisma.schedule.deleteMany({ where: { classId: demoClass.classId } });

  // 2. Tạo đúng 12 buổi học chuẩn (08:00 - 10:00) & 4 bài đăng tài liệu/bài tập
  const schedules = [];
  for (let w = 0; w < 12; w++) {
    const lessonTime = new Date(startDate.getTime() + (w * 7 + 2) * 24 * 60 * 60 * 1000);
    lessonTime.setHours(8, 0, 0, 0);

    const endTime = new Date(lessonTime);
    endTime.setHours(10, 0, 0, 0);

    const sch = await prisma.schedule.create({
      data: {
        classId: demoClass.classId,
        lessonTopic: `Chuyên đề Tuần ${w + 1}`,
        room: 'P.302',
        startTime: lessonTime,
        endTime
      }
    });
    schedules.push(sch);
  }

  const posts = [];
  for (let p = 0; p < 4; p++) {
    const postTime = new Date(startDate.getTime() + (p * 20 + 1) * 24 * 60 * 60 * 1000);
    postTime.setHours(9, 0, 0, 0);

    const post = await prisma.post.create({
      data: {
        title: `Tài liệu & Bài tập số ${p + 1}`,
        content: 'Nội dung học tập tuần',
        category: p % 2 === 0 ? 'MATERIAL' : 'ASSIGNMENT',
        classId: demoClass.classId,
        teacherId: teacher.teacherId,
        createdAt: postTime
      }
    });
    posts.push(post);
  }

  // 3. Định nghĩa 6 hồ sơ học sinh đại diện cho các mức rủi ro
  const profiles = [
    { id: 'HS_ML_01', name: 'Nguyễn Văn An', gender: 'Nam', pattern: 'EXCELLENT', comp: 9.0, mid: 8.8 },
    { id: 'HS_ML_02', name: 'Trần Thị Bình', gender: 'Nữ', pattern: 'GOOD', comp: 7.8, mid: 7.5 },
    { id: 'HS_ML_03', name: 'Lê Hoàng Cường', gender: 'Nam', pattern: 'BORDERLINE', comp: 5.5, mid: 5.0 },
    { id: 'HS_ML_04', name: 'Phạm Minh Dung', gender: 'Nữ', pattern: 'DROPOUT_MID', comp: 6.0, mid: 3.5 },
    { id: 'HS_ML_05', name: 'Hoàng Văn Em', gender: 'Nam', pattern: 'HIGH_RISK', comp: 3.0, mid: 2.5 },
    { id: 'HS_ML_06', name: 'Vũ Thị Giang', gender: 'Nữ', pattern: 'LATE_IMPROVE', comp: 6.5, mid: 6.8 }
  ];

  for (const pf of profiles) {
    const userId = `u_${pf.id.toLowerCase()}`;
    await prisma.user.upsert({
      where: { userId },
      update: { password: STUDENT_HASHED_PASSWORD },
      create: {
        userId,
        username: pf.id.toLowerCase(),
        email: `${pf.id.toLowerCase()}@glassic.edu.vn`,
        password: STUDENT_HASHED_PASSWORD,
        role: 'STUDENT'
      }
    });

    await prisma.student.upsert({
      where: { studentId: pf.id },
      update: {},
      create: {
        studentId: pf.id,
        studentName: pf.name,
        dateOfBirth: '2005-05-15',
        phoneNumber: '0900000000',
        email: `${pf.id.toLowerCase()}@glassic.edu.vn`,
        gender: pf.gender,
        address: 'Hà Nội',
        userId
      }
    });

    await prisma.student_Class.upsert({
      where: { studentId_classId: { studentId: pf.id, classId: demoClass.classId } },
      update: { joinDate: startDate },
      create: { studentId: pf.id, classId: demoClass.classId, joinDate: startDate }
    });

    // Sinh điểm danh & click từng tuần theo kịch bản
    let presentCount = 0;
    for (let w = 0; w < 12; w++) {
      let isPresent = true;
      let weeklyClicks = 4;

      if (pf.pattern === 'EXCELLENT') { isPresent = true; weeklyClicks = 6; }
      else if (pf.pattern === 'GOOD') { isPresent = w !== 4; weeklyClicks = 4; }
      else if (pf.pattern === 'BORDERLINE') { isPresent = w % 3 !== 0; weeklyClicks = 2; }
      else if (pf.pattern === 'DROPOUT_MID') { isPresent = w < 5; weeklyClicks = w < 5 ? 4 : 0; }
      else if (pf.pattern === 'HIGH_RISK') { isPresent = w < 2; weeklyClicks = w === 0 ? 1 : 0; }
      else if (pf.pattern === 'LATE_IMPROVE') { isPresent = w >= 4; weeklyClicks = w >= 4 ? 5 : 1; }

      if (isPresent) presentCount++;

      await prisma.attendanceRecord.upsert({
        where: { scheduleId_studentId: { scheduleId: schedules[w].scheduleId, studentId: pf.id } },
        update: { status: isPresent ? 'PRESENT' : 'ABSENT' },
        create: {
          scheduleId: schedules[w].scheduleId,
          studentId: pf.id,
          status: isPresent ? 'PRESENT' : 'ABSENT'
        }
      });

      const weekTime = new Date(startDate.getTime() + (w * 7 + 3) * 24 * 60 * 60 * 1000);
      for (let c = 0; c < weeklyClicks; c++) {
        await prisma.postClick.create({
          data: {
            postId: posts[w % posts.length].id,
            studentId: pf.id,
            actionType: c % 2 === 0 ? 'VIEW' : 'DOWNLOAD',
            createdAt: new Date(weekTime.getTime() + c * 60000)
          }
        });
      }
    }

    const attScore = Number(((presentCount / 12) * 10).toFixed(2));
    const avgScore = Number((attScore * 0.1 + pf.comp * 0.2 + pf.mid * 0.3 + pf.mid * 0.4).toFixed(2));
    const classification =
      avgScore >= 8 ? 'Giỏi' : avgScore >= 6.5 ? 'Khá' : avgScore >= 5 ? 'Trung bình' : 'Yếu';

    await prisma.grade.upsert({
      where: { studentId_classId: { studentId: pf.id, classId: demoClass.classId } },
      update: {
        attendanceScore: attScore,
        componentScore: pf.comp,
        midtermScore: pf.mid,
        averageScore: avgScore,
        classification
      },
      create: {
        studentId: pf.id,
        classId: demoClass.classId,
        attendanceScore: attScore,
        componentScore: pf.comp,
        midtermScore: pf.mid,
        averageScore: avgScore,
        classification
      }
    });
  }

  console.log('Đã dọn dữ liệu trùng và nạp lại 12 tuần chuẩn cho lớp ML_TEST_12W!');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());