import { PrismaClient } from '@prisma/client';
import { scrypt, randomBytes } from 'crypto';
import { promisify } from 'util';

const scryptAsync = promisify(scrypt);
const prisma = new PrismaClient();

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const buf = await scryptAsync(password, salt, 64);
  return `${buf.toString('hex')}.${salt}`;
}

function classifyScore(avg) {
  if (avg === null || avg === undefined) return null;
  if (avg >= 9.0) return 'Xuất sắc';
  if (avg >= 8.0) return 'Giỏi';
  if (avg >= 6.5) return 'Khá';
  if (avg >= 5.0) return 'Trung bình';
  return 'Yếu';
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

// Tạo Date theo giờ Việt Nam (UTC+7) dựa trên offset ngày so với hôm nay
function vnDateOffset(dayOffset, hour = 8, minute = 0) {
  const now = new Date();
  const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const baseUtcMs = Date.UTC(
    vnNow.getUTCFullYear(),
    vnNow.getUTCMonth(),
    vnNow.getUTCDate() + dayOffset,
    hour - 7,
    minute,
    0,
    0
  );
  return new Date(baseUtcMs);
}

// Tìm các ngày khớp thứ trong tuần (0=CN, 1=T2..6=T7) trong khoảng [startOffset, endOffset]
function getMatchingDayOffsets(startOffset, endOffset, weekdays) {
  const result = [];
  const now = new Date();
  const vnNow = new Date(now.getTime() + 7 * 60 * 60 * 1000);
  const y = vnNow.getUTCFullYear();
  const m = vnNow.getUTCMonth();
  const d = vnNow.getUTCDate();
  for (let off = startOffset; off <= endOffset; off++) {
    const dt = new Date(Date.UTC(y, m, d + off));
    if (weekdays.includes(dt.getUTCDay())) {
      result.push(off);
    }
  }
  return result;
}

// ==================== 1. DỮ LIỆU 20 GIÁO VIÊN ====================
const TEACHERS_DATA = [
  { id: 'GV01', name: 'Nguyễn Minh Quân', dob: '1986-03-14', phone: '0912345001', gender: 'Nam', address: '125 Cầu Giấy, Hà Nội' },
  { id: 'GV02', name: 'Trần Thị Mai Lan', dob: '1989-07-22', phone: '0912345002', gender: 'Nữ', address: '48 Nguyễn Chí Thanh, Đống Đa, Hà Nội' },
  { id: 'GV03', name: 'Lê Hoàng Sơn', dob: '1984-11-05', phone: '0912345003', gender: 'Nam', address: '82 Láng Hạ, Ba Đình, Hà Nội' },
  { id: 'GV04', name: 'Phạm Thùy Dương', dob: '1991-02-19', phone: '0912345004', gender: 'Nữ', address: '16 Trần Duy Hưng, Cầu Giấy, Hà Nội' },
  { id: 'GV05', name: 'Hoàng Quốc Việt', dob: '1987-09-30', phone: '0912345005', gender: 'Nam', address: '204 Giải Phóng, Hai Bà Trưng, Hà Nội' },
  { id: 'GV06', name: 'Vũ Thị Thanh Hà', dob: '1985-05-12', phone: '0912345006', gender: 'Nữ', address: '91 Kim Mã, Ba Đình, Hà Nội' },
  { id: 'GV07', name: 'Đặng Tuấn Anh', dob: '1990-08-25', phone: '0912345007', gender: 'Nam', address: '33 Lê Văn Lương, Thanh Xuân, Hà Nội' },
  { id: 'GV08', name: 'Bùi Ngọc Ánh', dob: '1988-01-17', phone: '0912345008', gender: 'Nữ', address: '75 Xã Đàn, Đống Đa, Hà Nội' },
  { id: 'GV09', name: 'Đỗ Đức Thắng', dob: '1983-12-03', phone: '0912345009', gender: 'Nam', address: '112 Hoàng Quốc Việt, Cầu Giấy, Hà Nội' },
  { id: 'GV10', name: 'Ngô Thị Phương Thảo', dob: '1993-04-28', phone: '0912345010', gender: 'Nữ', address: '54 Thái Hà, Đống Đa, Hà Nội' },
  // GV11..GV20: Giáo viên dự bị / chưa phân công lớp chủ nhiệm (để test bộ lọc & phân công mới)
  { id: 'GV11', name: 'Dương Văn Hải', dob: '1992-06-11', phone: '0912345011', gender: 'Nam', address: '27 Nguyễn Trãi, Thanh Xuân, Hà Nội' },
  { id: 'GV12', name: 'Lý Thị Hồng Nhung', dob: '1994-10-08', phone: '0912345012', gender: 'Nữ', address: '88 Phạm Văn Đồng, Bắc Từ Liêm, Hà Nội' },
  { id: 'GV13', name: 'Trịnh Quang Huy', dob: '1989-03-21', phone: '0912345013', gender: 'Nam', address: '19 Tố Hữu, Nam Từ Liêm, Hà Nội' },
  { id: 'GV14', name: 'Võ Thị Kim Chi', dob: '1991-09-15', phone: '0912345014', gender: 'Nữ', address: '63 Nguyễn Văn Cừ, Long Biên, Hà Nội' },
  { id: 'GV15', name: 'Phan Trọng Nghĩa', dob: '1986-07-04', phone: '0912345015', gender: 'Nam', address: '140 Minh Khai, Hai Bà Trưng, Hà Nội' },
  { id: 'GV16', name: 'Nguyễn Thị Thu Trang', dob: '1995-01-29', phone: '0912345016', gender: 'Nữ', address: '39 Chùa Bộc, Đống Đa, Hà Nội' },
  { id: 'GV17', name: 'Cao Xuân Trường', dob: '1988-11-18', phone: '0912345017', gender: 'Nam', address: '77 Hoàng Đạo Thúy, Cầu Giấy, Hà Nội' },
  { id: 'GV18', name: 'Hồ Thị Bích Ngọc', dob: '1993-05-07', phone: '0912345018', gender: 'Nữ', address: '15 Đội Cấn, Ba Đình, Hà Nội' },
  { id: 'GV19', name: 'Tạ Minh Đức', dob: '1990-12-22', phone: '0912345019', gender: 'Nam', address: '98 Quang Trung, Hà Đông, Hà Nội', googleOnly: true },
  { id: 'GV20', name: 'Lương Thị Khánh Linh', dob: '1994-08-09', phone: '0912345020', gender: 'Nữ', address: '42 Lý Thường Kiệt, Hoàn Kiếm, Hà Nội', googleOnly: true },
];

// ==================== 2. DỮ LIỆU 10 LỚP HỌC ====================
// Đủ 3 khối (Khối 10, 11, 12), đủ 3 trạng thái (ACTIVE, COMPLETED, ARCHIVED),
// có lớp khóa sổ điểm (isGradeLocked: true), đa dạng trọng số và không trùng giờ GVCN.
const CLASSES_DATA = [
  {
    classId: '10A1',
    className: 'Toán Nâng Cao 10A1',
    grade: 'Khối 10',
    maxStudents: 20,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV01',
    startOffset: -63,
    endOffset: 42,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: false,
    hasFinalGrades: true,
    scheduleConfig: { weekdays: [1, 3], startHour: 18, endHour: 20, room: 'P.201', fromOff: -42, toOff: 21 },
    topics: [
      'Mệnh đề & Tập hợp',
      'Bất phương trình bậc nhất hai ẩn',
      'Hàm số bậc hai & Đồ thị',
      'Hệ thức lượng trong tam giác',
      'Vectơ và các phép toán',
      'Tích vô hướng của hai vectơ',
      'Ôn tập kiểm tra giữa kỳ',
      'Phương trình đường thẳng trong mặt phẳng',
      'Phương trình đường tròn',
      'Ba đường Conic cơ bản',
      'Tổ hợp & Quy tắc đếm',
      'Xác suất cổ điển',
    ],
  },
  {
    classId: '10A2',
    className: 'Tiếng Anh IELTS Foundation 10A2',
    grade: 'Khối 10',
    maxStudents: 20,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV02',
    startOffset: -56,
    endOffset: 49,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: false,
    hasFinalGrades: false, // Đang học giữa kỳ, chưa thi cuối kỳ
    scheduleConfig: { weekdays: [2, 4], startHour: 18, endHour: 20, room: 'P.202', fromOff: -35, toOff: 21 },
    topics: [
      'IELTS Listening: Form & Note Completion',
      'Reading: Skimming & Scanning Strategies',
      'Grammar: Complex Sentences & Clauses',
      'Speaking Part 1: Daily Life & Education',
      'Writing Task 1: Line Graphs & Bar Charts',
      'Listening Part 2: Maps & Diagrams',
      'Midterm Mock Test & Feedback',
      'Writing Task 2: Opinion Essays',
      'Speaking Part 2: Cue Card Storytelling',
      'Reading: True / False / Not Given',
    ],
  },
  {
    classId: '10A3',
    className: 'Vật Lý Chuyên Đề 10A3',
    grade: 'Khối 10',
    maxStudents: 15,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV03',
    startOffset: -49,
    endOffset: 56,
    weights: { attendanceWeight: 0.15, componentWeight: 0.15, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: false,
    hasFinalGrades: true,
    scheduleConfig: { weekdays: [3, 5], startHour: 14, endHour: 16, room: 'Lab Lý 1', fromOff: -35, toOff: 21 },
    topics: [
      'Động học chất điểm & Chuyển động thẳng',
      'Chuyển động biến đổi đều & Rơi tự do',
      'Chuyển động ném ngang - ném xiên',
      'Ba định luật Newton',
      'Lực ma sát & Lực hướng tâm',
      'Thực hành đo gia tốc rơi tự do',
      'Công, Công suất & Động năng',
      'Định luật bảo toàn cơ năng',
      'Động lượng & Va chạm đàn hồi',
    ],
  },
  {
    classId: '10A4',
    className: 'Kỹ Năng Mềm & Tư Duy 10A4 (Tạm ngưng)',
    grade: 'Khối 10',
    maxStudents: 15,
    status: 'ARCHIVED',
    homeroomTeacherId: 'GV09',
    startOffset: -90,
    endOffset: -30,
    weights: { attendanceWeight: 0.2, componentWeight: 0.3, midtermWeight: 0.2, finalWeight: 0.3 },
    isGradeLocked: false,
    hasFinalGrades: false,
    scheduleConfig: { weekdays: [6], startHour: 9, endHour: 11, room: 'P.105', fromOff: -75, toOff: -45 },
    topics: [
      'Kỹ năng quản lý thời gian hiệu quả',
      'Tư duy phản biện & Giải quyết vấn đề',
      'Kỹ năng thuyết trình trước đám đông',
      'Làm việc nhóm & Giao tiếp hiệu quả',
    ],
  },
  {
    classId: '11A1',
    className: 'Lập Trình & Thuật Toán 11A1',
    grade: 'Khối 11',
    maxStudents: 20,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV04',
    startOffset: -84, // Đủ 12 tuần để test AI Analytics / ML dự đoán rủi ro
    endOffset: 28,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: false,
    hasFinalGrades: false,
    scheduleConfig: { weekdays: [1, 4], startHour: 16, endHour: 18, room: 'Lab Tin 1', fromOff: -80, toOff: 18 },
    topics: [
      'Ôn tập C++/Python & Độ phức tạp thuật toán',
      'Mảng, Chuỗi & Kỹ thuật hai con trỏ',
      'Tìm kiếm nhị phân & Sắp xếp nâng cao',
      'Ngăn xếp (Stack) & Hàng đợi (Queue)',
      'Đệ quy & Quay lui (Backtracking)',
      'Quy hoạch động cơ bản (DP 1D)',
      'Quy hoạch động nâng cao (Knapsack, LCS)',
      'Đồ thị: Biểu diễn & Duyệt BFS/DFS',
      'Đường đi ngắn nhất (Dijkstra)',
      'Cây khung nhỏ nhất (Kruskal & Prim)',
      'Cấu trúc dữ liệu Segment Tree',
      'Tổng kết dự án & Thi thử Olympic Tin học',
    ],
  },
  {
    classId: '11A2',
    className: 'Hóa Học Thực Hành 11A2',
    grade: 'Khối 11',
    maxStudents: 15,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV05',
    startOffset: -56,
    endOffset: 49,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: false,
    hasFinalGrades: true,
    scheduleConfig: { weekdays: [2, 6], startHour: 14, endHour: 16, room: 'Lab Hóa 2', fromOff: -35, toOff: 21 },
    topics: [
      'Cân bằng hóa học & Nguyên lý Le Chatelier',
      'Sự điện li & pH của dung dịch',
      'Nitơ và hợp chất của Nitơ',
      'Lưu huỳnh & Axit Sunfuric',
      'Đại cương Hóa học Hữu cơ',
      'Hiđrocacbon no (Ankan)',
      'Hiđrocacbon không no (Anken, Ankin)',
      'Dẫn xuất Halogen & Ancol',
      'Anđehit - Xeton - Axit cacboxylic',
    ],
  },
  {
    classId: '11A3',
    className: 'Ngữ Văn Chuyên Sâu 11A3',
    grade: 'Khối 11',
    maxStudents: 20,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV01', // GV01 dạy 2 lớp (10A1 T2/T4 18-20h, 11A3 T3/T5 18-20h -> không trùng!)
    startOffset: -70,
    endOffset: 21,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: true, // Đã khóa sổ điểm để test trạng thái khóa sổ!
    hasFinalGrades: true,
    scheduleConfig: { weekdays: [2, 4], startHour: 18, endHour: 20, room: 'P.205', fromOff: -42, toOff: 14 },
    topics: [
      'Văn học trung đại Việt Nam - Chiều sâu nhân đạo',
      'Thơ mới 1932–1945 & Cảm hứng lãng mạn',
      'Truyện ngắn hiện thực phê phán',
      'Kỹ năng phân tích cấu trúc bài nghị luận văn học',
      'Nghị luận xã hội về tư tưởng đạo lý',
      'Chuyên đề so sánh hai tác phẩm văn học',
      'Thực hành viết bài tổng hợp cuối kỳ',
      'Chữa bài & Tổng kết điểm khóa học',
    ],
  },
  {
    classId: '12A1',
    className: 'Luyện Thi Đại Học Toán 12A1',
    grade: 'Khối 12',
    maxStudents: 20,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV06',
    startOffset: -63,
    endOffset: 63,
    weights: { attendanceWeight: 0.1, componentWeight: 0.15, midtermWeight: 0.25, finalWeight: 0.5 },
    isGradeLocked: false,
    hasFinalGrades: true,
    scheduleConfig: { weekdays: [1, 3, 5], startHour: 8, endHour: 10, room: 'P.301', fromOff: -28, toOff: 21 },
    topics: [
      'Khảo sát & Ứng dụng đạo hàm tìm cực trị',
      'Giá trị lớn nhất - nhỏ nhất & Tiệm cận',
      'Hàm số mũ và Logarit',
      'Phương trình - Bất phương trình Logarit',
      'Nguyên hàm & Các phương pháp tính',
      'Tích phân và Ứng dụng tính diện tích/thể tích',
      'Hình học không gian Oxyz',
      'Phương trình mặt phẳng & đường thẳng Oxyz',
      'Xác suất có điều kiện & Công thức Bayes',
      'Giải đề thi thử THPT Quốc Gia số 01',
      'Giải đề thi thử THPT Quốc Gia số 02',
    ],
  },
  {
    classId: '12A2',
    className: 'Luyện Thi IELTS 7.0+ 12A2',
    grade: 'Khối 12',
    maxStudents: 15,
    status: 'ACTIVE',
    homeroomTeacherId: 'GV07',
    startOffset: -56,
    endOffset: 56,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: false,
    hasFinalGrades: false,
    scheduleConfig: { weekdays: [6, 0], startHour: 14, endHour: 16, room: 'P.302', fromOff: -35, toOff: 21 },
    topics: [
      'Academic Writing Task 1: Process & Mixed Charts',
      'Writing Task 2: Discussion & Problem-Solution',
      'Reading Passage 3: Inference & Matching Headings',
      'Listening Part 3 & 4: Academic Lectures',
      'Speaking Part 3: Abstract Discussion & Idioms',
      'Full 4-Skills Mock Test #1',
      'Error Analysis & Lexical Resource Upgrade',
      'Full 4-Skills Mock Test #2',
    ],
  },
  {
    classId: '12A3',
    className: 'Khóa Hè Tăng Tốc 12A3 (Hoàn thành)',
    grade: 'Khối 12',
    maxStudents: 20,
    status: 'COMPLETED',
    homeroomTeacherId: 'GV08',
    startOffset: -126,
    endOffset: -14,
    weights: { attendanceWeight: 0.1, componentWeight: 0.2, midtermWeight: 0.3, finalWeight: 0.4 },
    isGradeLocked: true,
    hasFinalGrades: true,
    scheduleConfig: { weekdays: [2, 5], startHour: 8, endHour: 10, room: 'P.305', fromOff: -84, toOff: -21 },
    topics: [
      'Tổng ôn Kiến thức nền tảng Khối 11',
      'Chuyên đề Giải tích Tăng tốc 1',
      'Chuyên đề Giải tích Tăng tốc 2',
      'Hình học không gian tổng hợp',
      'Kiểm tra đánh giá giữa khóa',
      'Luyện đề tốc độ 90 phút - Đề 01',
      'Luyện đề tốc độ 90 phút - Đề 02',
      'Thi cuối khóa & Tổng kết trao chứng nhận',
    ],
  },
];

// ==================== 3. DỮ LIỆU 40 HỌC SINH ====================
const STUDENTS_DATA = [
  // --- 10A1 (HS01..HS04 ACTIVE) ---
  { id: 'HS01', name: 'Nguyễn Gia Bảo', dob: '2010-02-14', phone: '0981000001', gender: 'Nam', address: 'Cầu Giấy, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS02', name: 'Trần Ngọc Minh Châu', dob: '2010-05-22', phone: '0981000002', gender: 'Nữ', address: 'Đống Đa, Hà Nội', tier: 'GOOD' },
  { id: 'HS03', name: 'Lê Hoàng Nam', dob: '2010-08-19', phone: '0981000003', gender: 'Nam', address: 'Ba Đình, Hà Nội', tier: 'AVERAGE' },
  { id: 'HS04', name: 'Phạm Khánh Vy', dob: '2010-11-03', phone: '0981000004', gender: 'Nữ', address: 'Thanh Xuân, Hà Nội', tier: 'FAIR' },

  // --- 10A2 (HS05..HS08 ACTIVE; HS05 đã TRANSFERRED từ 10A1) ---
  { id: 'HS05', name: 'Hoàng Nhật Minh', dob: '2010-04-11', phone: '0981000005', gender: 'Nam', address: 'Hai Bà Trưng, Hà Nội', tier: 'GOOD' },
  { id: 'HS06', name: 'Vũ Thảo Linh', dob: '2010-07-28', phone: '0981000006', gender: 'Nữ', address: 'Cầu Giấy, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS07', name: 'Đặng Quốc Khánh', dob: '2010-09-02', phone: '0981000007', gender: 'Nam', address: 'Hoàng Mai, Hà Nội', tier: 'FAIR' },
  { id: 'HS08', name: 'Bùi Phương Anh', dob: '2010-01-16', phone: '0981000008', gender: 'Nữ', address: 'Long Biên, Hà Nội', tier: 'WEAK' },

  // --- 10A3 (HS09..HS11 ACTIVE) ---
  { id: 'HS09', name: 'Đỗ Tuấn Kiệt', dob: '2010-06-25', phone: '0981000009', gender: 'Nam', address: 'Tây Hồ, Hà Nội', tier: 'GOOD' },
  { id: 'HS10', name: 'Ngô Hà My', dob: '2010-10-12', phone: '0981000010', gender: 'Nữ', address: 'Đống Đa, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS11', name: 'Dương Minh Hiếu', dob: '2010-03-07', phone: '0981000011', gender: 'Nam', address: 'Hà Đông, Hà Nội', tier: 'AVERAGE' },

  // --- 11A1 (HS12..HS17 ACTIVE - 6 hồ sơ chuẩn để test AI Analytics đủ 6 mức rủi ro!) ---
  { id: 'HS12', name: 'Nguyễn Đức Anh', dob: '2009-01-20', phone: '0981000012', gender: 'Nam', address: 'Cầu Giấy, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS13', name: 'Trần Bảo Trâm', dob: '2009-04-15', phone: '0981000013', gender: 'Nữ', address: 'Ba Đình, Hà Nội', tier: 'GOOD' },
  { id: 'HS14', name: 'Lê Quang Vinh', dob: '2009-07-08', phone: '0981000014', gender: 'Nam', address: 'Thanh Xuân, Hà Nội', tier: 'FAIR' },
  { id: 'HS15', name: 'Phạm Thu Hiền', dob: '2009-09-29', phone: '0981000015', gender: 'Nữ', address: 'Đống Đa, Hà Nội', tier: 'AVERAGE' },
  { id: 'HS16', name: 'Hoàng Gia Huy', dob: '2009-11-14', phone: '0981000016', gender: 'Nam', address: 'Nam Từ Liêm, Hà Nội', tier: 'HIGH_RISK' },
  { id: 'HS17', name: 'Vũ Mai Phương', dob: '2009-05-03', phone: '0981000017', gender: 'Nữ', address: 'Hai Bà Trưng, Hà Nội', tier: 'WEAK' },

  // --- 11A2 (HS18..HS20 ACTIVE; HS18 đã TRANSFERRED từ 11A1) ---
  { id: 'HS18', name: 'Đặng Hải Đăng', dob: '2009-02-27', phone: '0981000018', gender: 'Nam', address: 'Bắc Từ Liêm, Hà Nội', tier: 'GOOD' },
  { id: 'HS19', name: 'Bùi Thanh Trúc', dob: '2009-08-11', phone: '0981000019', gender: 'Nữ', address: 'Cầu Giấy, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS20', name: 'Đỗ Mạnh Cường', dob: '2009-12-05', phone: '0981000020', gender: 'Nam', address: 'Hoàn Kiếm, Hà Nội', tier: 'FAIR' },

  // --- 11A3 (HS21..HS24 ACTIVE - lớp đã khóa sổ điểm) ---
  { id: 'HS21', name: 'Ngô Minh Thư', dob: '2009-03-18', phone: '0981000021', gender: 'Nữ', address: 'Đống Đa, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS22', name: 'Trịnh Hoàng Long', dob: '2009-06-21', phone: '0981000022', gender: 'Nam', address: 'Thanh Xuân, Hà Nội', tier: 'GOOD' },
  { id: 'HS23', name: 'Lý Ngọc Diệp', dob: '2009-10-09', phone: '0981000023', gender: 'Nữ', address: 'Ba Đình, Hà Nội', tier: 'FAIR' },
  { id: 'HS24', name: 'Phan Việt Hoàng', dob: '2009-04-30', phone: '0981000024', gender: 'Nam', address: 'Hà Đông, Hà Nội', tier: 'AVERAGE' },

  // --- 12A1 (HS25..HS28 ACTIVE; HS25 đã TRANSFERRED từ 12A2) ---
  { id: 'HS25', name: 'Nguyễn Tiến Đạt', dob: '2008-01-12', phone: '0981000025', gender: 'Nam', address: 'Cầu Giấy, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS26', name: 'Trần Khánh Huyền', dob: '2008-05-19', phone: '0981000026', gender: 'Nữ', address: 'Hai Bà Trưng, Hà Nội', tier: 'GOOD' },
  { id: 'HS27', name: 'Lê Trung Kiên', dob: '2008-08-23', phone: '0981000027', gender: 'Nam', address: 'Hoàng Mai, Hà Nội', tier: 'FAIR' },
  { id: 'HS28', name: 'Phạm Quỳnh Anh', dob: '2008-11-06', phone: '0981000028', gender: 'Nữ', address: 'Đống Đa, Hà Nội', tier: 'WEAK' },

  // --- 12A2 (HS29..HS31 ACTIVE; HS31 cũng có lịch sử COMPLETED ở 12A3!) ---
  { id: 'HS29', name: 'Hoàng Minh Khôi', dob: '2008-03-27', phone: '0981000029', gender: 'Nam', address: 'Ba Đình, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS30', name: 'Vũ Diệu Linh', dob: '2008-07-14', phone: '0981000030', gender: 'Nữ', address: 'Tây Hồ, Hà Nội', tier: 'GOOD' },
  { id: 'HS31', name: 'Đặng Bảo Lâm', dob: '2008-09-08', phone: '0981000031', gender: 'Nam', address: 'Cầu Giấy, Hà Nội', tier: 'GOOD' },

  // --- 12A3 COMPLETED (HS32..HS34 đã hoàn thành khóa hè; không học lớp ACTIVE) ---
  { id: 'HS32', name: 'Bùi Thị Lan Anh', dob: '2008-02-04', phone: '0981000032', gender: 'Nữ', address: 'Long Biên, Hà Nội', tier: 'EXCELLENT' },
  { id: 'HS33', name: 'Đỗ Quang Minh', dob: '2008-06-17', phone: '0981000033', gender: 'Nam', address: 'Thanh Xuân, Hà Nội', tier: 'FAIR' },
  { id: 'HS34', name: 'Ngô Thu Uyên', dob: '2008-10-25', phone: '0981000034', gender: 'Nữ', address: 'Đống Đa, Hà Nội', tier: 'AVERAGE' },

  // --- DROPPED (HS35..HS37 đã thôi học, vẫn bảo toàn lịch sử điểm danh/điểm/hóa đơn) ---
  { id: 'HS35', name: 'Cao Thành Nam', dob: '2010-04-02', phone: '0981000035', gender: 'Nam', address: 'Hà Đông, Hà Nội', tier: 'HIGH_RISK' },
  { id: 'HS36', name: 'Hồ Phương Thảo', dob: '2009-07-30', phone: '0981000036', gender: 'Nữ', address: 'Hoàng Mai, Hà Nội', tier: 'WEAK' },
  { id: 'HS37', name: 'Tạ Văn Dũng', dob: '2010-12-11', phone: '0981000037', gender: 'Nam', address: 'Nam Từ Liêm, Hà Nội', tier: 'AVERAGE' },

  // --- Học sinh MỚI CHƯA XẾP LỚP (HS38..HS40 - để Admin test gán vào lớp & xóa học sinh sạch) ---
  { id: 'HS38', name: 'Lương Gia Hân', dob: '2010-05-09', phone: '0981000038', gender: 'Nữ', address: 'Cầu Giấy, Hà Nội', tier: 'GOOD' },
  { id: 'HS39', name: 'Nguyễn Hữu Phước', dob: '2009-08-16', phone: '0981000039', gender: 'Nam', address: 'Ba Đình, Hà Nội', tier: 'FAIR', googleOnly: true },
  { id: 'HS40', name: 'Trần Thanh Tâm', dob: '2008-11-28', phone: '0981000040', gender: 'Nữ', address: 'Hoàn Kiếm, Hà Nội', tier: 'GOOD', googleOnly: true },
];

// ==================== 4. PHÂN BỔ GHI DANH (ĐỦ 4 TRẠNG THÁI) ====================
const ENROLLMENTS_PLAN = [
  // 10A1 (4 ACTIVE + 1 TRANSFERRED)
  { studentId: 'HS01', classId: '10A1', status: 'ACTIVE', joinOffset: -60 },
  { studentId: 'HS02', classId: '10A1', status: 'ACTIVE', joinOffset: -60 },
  { studentId: 'HS03', classId: '10A1', status: 'ACTIVE', joinOffset: -58 },
  { studentId: 'HS04', classId: '10A1', status: 'ACTIVE', joinOffset: -55 },
  { studentId: 'HS05', classId: '10A1', status: 'TRANSFERRED', joinOffset: -60 }, // Chuyển sang 10A2

  // 10A2 (4 ACTIVE + 1 TRANSFERRED)
  { studentId: 'HS05', classId: '10A2', status: 'ACTIVE', joinOffset: -30 },
  { studentId: 'HS06', classId: '10A2', status: 'ACTIVE', joinOffset: -54 },
  { studentId: 'HS07', classId: '10A2', status: 'ACTIVE', joinOffset: -54 },
  { studentId: 'HS08', classId: '10A2', status: 'ACTIVE', joinOffset: -50 },
  { studentId: 'HS09', classId: '10A2', status: 'TRANSFERRED', joinOffset: -54 }, // Chuyển sang 10A3

  // 10A3 (3 ACTIVE + 1 DROPPED)
  { studentId: 'HS09', classId: '10A3', status: 'ACTIVE', joinOffset: -28 },
  { studentId: 'HS10', classId: '10A3', status: 'ACTIVE', joinOffset: -48 },
  { studentId: 'HS11', classId: '10A3', status: 'ACTIVE', joinOffset: -48 },
  { studentId: 'HS35', classId: '10A3', status: 'DROPPED', joinOffset: -48 },

  // 10A4 ARCHIVED (1 DROPPED + 1 TRANSFERRED)
  { studentId: 'HS37', classId: '10A4', status: 'DROPPED', joinOffset: -85 },
  { studentId: 'HS04', classId: '10A4', status: 'TRANSFERRED', joinOffset: -85 },

  // 11A1 (6 ACTIVE + 1 TRANSFERRED) -> Đủ 12 tuần cho ML Analytics
  { studentId: 'HS12', classId: '11A1', status: 'ACTIVE', joinOffset: -84 },
  { studentId: 'HS13', classId: '11A1', status: 'ACTIVE', joinOffset: -84 },
  { studentId: 'HS14', classId: '11A1', status: 'ACTIVE', joinOffset: -84 },
  { studentId: 'HS15', classId: '11A1', status: 'ACTIVE', joinOffset: -84 },
  { studentId: 'HS16', classId: '11A1', status: 'ACTIVE', joinOffset: -84 },
  { studentId: 'HS17', classId: '11A1', status: 'ACTIVE', joinOffset: -84 },
  { studentId: 'HS18', classId: '11A1', status: 'TRANSFERRED', joinOffset: -84 }, // Chuyển sang 11A2

  // 11A2 (3 ACTIVE + 1 DROPPED)
  { studentId: 'HS18', classId: '11A2', status: 'ACTIVE', joinOffset: -32 },
  { studentId: 'HS19', classId: '11A2', status: 'ACTIVE', joinOffset: -55 },
  { studentId: 'HS20', classId: '11A2', status: 'ACTIVE', joinOffset: -55 },
  { studentId: 'HS36', classId: '11A2', status: 'DROPPED', joinOffset: -55 },

  // 11A3 (4 ACTIVE - khóa sổ điểm)
  { studentId: 'HS21', classId: '11A3', status: 'ACTIVE', joinOffset: -68 },
  { studentId: 'HS22', classId: '11A3', status: 'ACTIVE', joinOffset: -68 },
  { studentId: 'HS23', classId: '11A3', status: 'ACTIVE', joinOffset: -65 },
  { studentId: 'HS24', classId: '11A3', status: 'ACTIVE', joinOffset: -65 },

  // 12A1 (4 ACTIVE)
  { studentId: 'HS25', classId: '12A1', status: 'ACTIVE', joinOffset: -60 },
  { studentId: 'HS26', classId: '12A1', status: 'ACTIVE', joinOffset: -60 },
  { studentId: 'HS27', classId: '12A1', status: 'ACTIVE', joinOffset: -58 },
  { studentId: 'HS28', classId: '12A1', status: 'ACTIVE', joinOffset: -58 },

  // 12A2 (3 ACTIVE + 1 TRANSFERRED)
  { studentId: 'HS29', classId: '12A2', status: 'ACTIVE', joinOffset: -55 },
  { studentId: 'HS30', classId: '12A2', status: 'ACTIVE', joinOffset: -55 },
  { studentId: 'HS31', classId: '12A2', status: 'ACTIVE', joinOffset: -50 },
  { studentId: 'HS25', classId: '12A2', status: 'TRANSFERRED', joinOffset: -56 },

  // 12A3 COMPLETED (4 COMPLETED: HS31..HS34)
  { studentId: 'HS31', classId: '12A3', status: 'COMPLETED', joinOffset: -125 },
  { studentId: 'HS32', classId: '12A3', status: 'COMPLETED', joinOffset: -125 },
  { studentId: 'HS33', classId: '12A3', status: 'COMPLETED', joinOffset: -125 },
  { studentId: 'HS34', classId: '12A3', status: 'COMPLETED', joinOffset: -125 },
];

// Bảng điểm chuẩn theo từng tier học lực
const TIER_PROFILE = {
  EXCELLENT: { comp: 9.4, mid: 9.2, fin: 9.5, clicksPerPost: 4, comment: 'Ý thức học tập rất tốt, nắm chắc kiến thức và tích cực phát biểu.' },
  GOOD:      { comp: 8.4, mid: 8.2, fin: 8.5, clicksPerPost: 3, comment: 'Học tập chăm chỉ, tiếp thu nhanh, cần phát huy ở phần bài tập nâng cao.' },
  FAIR:      { comp: 7.2, mid: 7.0, fin: 7.4, clicksPerPost: 2, comment: 'Nắm được kiến thức cơ bản, nên luyện thêm đề để tăng tốc độ làm bài.' },
  AVERAGE:   { comp: 5.8, mid: 5.5, fin: 5.9, clicksPerPost: 1, comment: 'Cần tập trung hơn trong giờ học và hoàn thành đầy đủ bài tập về nhà.' },
  WEAK:      { comp: 4.2, mid: 3.8, fin: 4.3, clicksPerPost: 1, comment: 'Hổng kiến thức nền tảng, cần kèm cặp bổ sung và đi học chuyên cần hơn.' },
  HIGH_RISK: { comp: 3.2, mid: 2.8, fin: 3.0, clicksPerPost: 0, comment: 'Nguy cơ không đạt cao do nghỉ học nhiều và ít tương tác tài liệu.' },
};

async function main() {
  console.log('==> Đang khởi tạo mật khẩu hash chuẩn (scrypt)...');
  const defaultPassHash = await hashPassword('Glassic@123');

  console.log('==> Đang làm sạch dữ liệu cũ (GIỮ NGUYÊN toàn bộ tài khoản SUPER_ADMIN & ADMIN)...');
  await prisma.postClick.deleteMany({});
  await prisma.post.deleteMany({});
  await prisma.attendanceRecord.deleteMany({});
  await prisma.grade.deleteMany({});
  await prisma.invoice.deleteMany({});
  await prisma.schedule.deleteMany({});
  await prisma.student_Class.deleteMany({});
  await prisma.class.deleteMany({});
  await prisma.student.deleteMany({});
  await prisma.teacher.deleteMany({});
  await prisma.user.deleteMany({
    where: { role: { in: ['TEACHER', 'STUDENT'] } },
  });

  // 1. Tạo 20 Giáo viên
  console.log('==> [1/7] Đang tạo 20 Giáo viên (GV01 - GV20)...');
  for (const t of TEACHERS_DATA) {
    const userId = `u_${t.id.toLowerCase()}`;
    const username = t.id.toLowerCase();
    const email = `${username}@glassic.edu.vn`;

    await prisma.user.create({
      data: {
        userId,
        username,
        email,
        password: t.googleOnly ? null : defaultPassHash,
        role: 'TEACHER',
      },
    });

    await prisma.teacher.create({
      data: {
        teacherId: t.id,
        teacherName: t.name,
        dateOfBirth: t.dob,
        phoneNumber: t.phone,
        email,
        gender: t.gender,
        address: t.address,
        userId,
      },
    });
  }

  // 2. Tạo 40 Học sinh
  console.log('==> [2/7] Đang tạo 40 Học sinh (HS01 - HS40)...');
  const studentMap = new Map();
  for (const s of STUDENTS_DATA) {
    const userId = `u_${s.id.toLowerCase()}`;
    const username = s.id.toLowerCase();
    const email = `${username}@glassic.edu.vn`;

    await prisma.user.create({
      data: {
        userId,
        username,
        email,
        password: s.googleOnly ? null : defaultPassHash,
        role: 'STUDENT',
      },
    });

    await prisma.student.create({
      data: {
        studentId: s.id,
        studentName: s.name,
        dateOfBirth: s.dob,
        phoneNumber: s.phone,
        email,
        gender: s.gender,
        address: s.address,
        userId,
      },
    });
    studentMap.set(s.id, s);
  }

  // 3. Tạo 10 Lớp học
  console.log('==> [3/7] Đang tạo 10 Lớp học (10A1 - 12A3)...');
  for (const c of CLASSES_DATA) {
    await prisma.class.create({
      data: {
        classId: c.classId,
        className: c.className,
        grade: c.grade,
        maxStudents: c.maxStudents,
        status: c.status,
        homeroomTeacherId: c.homeroomTeacherId,
        startDate: vnDateOffset(c.startOffset, 8, 0),
        endDate: vnDateOffset(c.endOffset, 17, 0),
        attendanceWeight: c.weights.attendanceWeight,
        componentWeight: c.weights.componentWeight,
        midtermWeight: c.weights.midtermWeight,
        finalWeight: c.weights.finalWeight,
        isGradeLocked: c.isGradeLocked,
      },
    });
  }

  // 4. Tạo Ghi danh (Student_Class)
  console.log('==> [4/7] Đang phân bổ ghi danh đủ 4 trạng thái (ACTIVE, COMPLETED, TRANSFERRED, DROPPED)...');
  for (const e of ENROLLMENTS_PLAN) {
    await prisma.student_Class.create({
      data: {
        studentId: e.studentId,
        classId: e.classId,
        status: e.status,
        joinDate: vnDateOffset(e.joinOffset, 8, 0),
      },
    });
  }

  // 5. Tạo Thời khóa biểu + Điểm danh (AttendanceRecord)
  console.log('==> [5/7] Đang thiết kế Thời khóa biểu & Điểm danh quá khứ...');
  let totalSchedules = 0;
  let totalAttendance = 0;
  const pastSchedulesByClass = new Map();

  for (const c of CLASSES_DATA) {
    const cfg = c.scheduleConfig;
    const dayOffsets = getMatchingDayOffsets(cfg.fromOff, cfg.toOff, cfg.weekdays);
    const createdSchedules = [];

    for (let i = 0; i < dayOffsets.length; i++) {
      const off = dayOffsets[i];
      const topic = c.topics[i % c.topics.length];
      const sch = await prisma.schedule.create({
        data: {
          classId: c.classId,
          lessonTopic: `Buổi ${i + 1}: ${topic}`,
          room: cfg.room,
          startTime: vnDateOffset(off, cfg.startHour, 0),
          endTime: vnDateOffset(off, cfg.endHour, 0),
        },
      });
      createdSchedules.push({ ...sch, dayOffset: off });
      totalSchedules++;
    }

    const pastSchedules = createdSchedules.filter((s) => s.dayOffset < 0);
    pastSchedulesByClass.set(c.classId, pastSchedules);

    const classEnrollments = ENROLLMENTS_PLAN.filter((e) => e.classId === c.classId);

    for (let idx = 0; idx < pastSchedules.length; idx++) {
      const sch = pastSchedules[idx];
      for (const enr of classEnrollments) {
        // Chỉ điểm danh các buổi sau ngày học sinh vào lớp;
        // nếu TRANSFERRED/DROPPED thì chỉ điểm danh khoảng nửa đầu trước khi chuyển/nghỉ
        if (sch.dayOffset < enr.joinOffset) continue;
        if (
          (enr.status === 'TRANSFERRED' || enr.status === 'DROPPED') &&
          idx >= Math.ceil(pastSchedules.length * 0.45)
        ) {
          continue;
        }

        const st = studentMap.get(enr.studentId);
        let state = 'PRESENT';
        let notes = null;

        if (st.tier === 'EXCELLENT') {
          state = 'PRESENT';
        } else if (st.tier === 'GOOD') {
          if (idx % 9 === 5) {
            state = 'EXCUSED';
            notes = 'Xin phép nghỉ vì tham gia thi học sinh giỏi';
          }
        } else if (st.tier === 'FAIR') {
          if (idx % 6 === 4) {
            state = 'EXCUSED';
            notes = 'Gia đình xin nghỉ ốm';
          } else if (idx % 7 === 6) {
            state = 'ABSENT';
            notes = 'Vắng không phép';
          }
        } else if (st.tier === 'AVERAGE') {
          if (idx % 4 === 2) {
            state = 'ABSENT';
            notes = 'Vắng không báo trước';
          } else if (idx % 5 === 3) {
            state = 'EXCUSED';
            notes = 'Có đơn xin phép phụ huynh';
          }
        } else if (st.tier === 'WEAK') {
          if (idx % 3 === 1) {
            state = 'ABSENT';
            notes = 'Nghỉ không phép, đã nhắc nhở';
          } else if (idx % 5 === 4) {
            state = 'EXCUSED';
            notes = 'Nghỉ có phép';
          }
        } else if (st.tier === 'HIGH_RISK') {
          // Bỏ học dần từ giữa khóa -> ML phát hiện HIGH RISK cực chuẩn
          if (idx >= 3 && idx % 5 !== 0) {
            state = 'ABSENT';
            notes = 'Vắng nhiều buổi liên tiếp, cần liên hệ phụ huynh';
          }
        }

        await prisma.attendanceRecord.create({
          data: {
            scheduleId: sch.scheduleId,
            studentId: enr.studentId,
            status: state,
            notes,
            recordedAt: vnDateOffset(sch.dayOffset, cfg.startHour, 15),
          },
        });
        totalAttendance++;
      }
    }
  }

  // 6. Tạo Bảng điểm (Grade) khớp công thức trọng số & Tạo Bài đăng (Post) + PostClick
  console.log('==> [6/7] Đang tính toán Bảng điểm (đủ 5 xếp loại) & Bài đăng / Lượt tương tác...');
  let totalGrades = 0;
  let totalPosts = 0;
  let totalClicks = 0;

  for (const c of CLASSES_DATA) {
    const pastSchedules = pastSchedulesByClass.get(c.classId) || [];
    const classEnrollments = ENROLLMENTS_PLAN.filter(
      (e) => e.classId === c.classId && (e.status === 'ACTIVE' || e.status === 'COMPLETED')
    );

    // Lấy toàn bộ attendance của lớp để tính attendanceScore chuẩn như backend
    const allAtts = await prisma.attendanceRecord.findMany({
      where: { schedule: { classId: c.classId } },
      select: { studentId: true, status: true },
    });

    const attByStudent = new Map();
    for (const a of allAtts) {
      const cur = attByStudent.get(a.studentId) || { present: 0, excused: 0, absent: 0 };
      if (a.status === 'PRESENT') cur.present++;
      else if (a.status === 'EXCUSED') cur.excused++;
      else cur.absent++;
      attByStudent.set(a.studentId, cur);
    }

    for (let i = 0; i < classEnrollments.length; i++) {
      const enr = classEnrollments[i];
      const st = studentMap.get(enr.studentId);
      const prof = TIER_PROFILE[st.tier] || TIER_PROFILE.FAIR;
      const jitter = ((i % 3) - 1) * 0.2; // Tạo độ lệch tự nhiên giữa các học sinh

      const attStat = attByStudent.get(enr.studentId);
      const denom = Math.max(pastSchedules.length, 1);
      const attendanceScore = attStat
        ? round2(Math.min(10, ((attStat.present * 1.0 + attStat.excused * 0.5) / denom) * 10))
        : 8.5;

      const componentScore = round2(Math.max(1, Math.min(10, prof.comp + jitter)));
      const midtermScore = round2(Math.max(1, Math.min(10, prof.mid + jitter)));
      const finalScore = c.hasFinalGrades
        ? round2(Math.max(1, Math.min(10, prof.fin + jitter)))
        : null;

      let averageScore = null;
      let classification = null;
      if (finalScore !== null) {
        const w = c.weights;
        const totalW = w.attendanceWeight + w.componentWeight + w.midtermWeight + w.finalWeight;
        averageScore = round2(
          (attendanceScore * w.attendanceWeight +
            componentScore * w.componentWeight +
            midtermScore * w.midtermWeight +
            finalScore * w.finalWeight) /
            totalW
        );
        classification = classifyScore(averageScore);
      }

      await prisma.grade.create({
        data: {
          studentId: enr.studentId,
          classId: c.classId,
          attendanceScore,
          componentScore,
          midtermScore,
          finalScore,
          averageScore,
          classification,
          comment: prof.comment,
        },
      });
      totalGrades++;
    }

    // Tạo 3 bài đăng cho mỗi lớp ACTIVE/COMPLETED, 1 bài cho lớp ARCHIVED
    const postSpecs =
      c.status === 'ARCHIVED'
        ? [
            {
              title: `[Thông báo] Tạm ngưng mở lớp ${c.className}`,
              content:
                'Trung tâm thông báo tạm ngưng lớp học để sắp xếp lại lịch trình. Các bạn học sinh có nhu cầu chuyển lớp vui lòng liên hệ Văn phòng Quản trị.',
              category: 'ANNOUNCEMENT',
              isPinned: true,
              dayOffset: -45,
              attachmentUrl: null,
            },
          ]
        : [
            {
              title: `[Ghim] Nội quy lớp học & Đề cương ${c.className}`,
              content: `Chào mừng các em đến với lớp ${c.className}.\n- Đi học đúng giờ, mang đầy đủ vở ghi và tài liệu.\n- Trọng số điểm: Chuyên cần ${Math.round(c.weights.attendanceWeight * 100)}%, Thành phần ${Math.round(c.weights.componentWeight * 100)}%, Giữa kỳ ${Math.round(c.weights.midtermWeight * 100)}%, Cuối kỳ ${Math.round(c.weights.finalWeight * 100)}%.`,
              category: 'ANNOUNCEMENT',
              isPinned: true,
              dayOffset: Math.max(c.startOffset + 2, -78),
              attachmentUrl: null,
            },
            {
              title: `Tài liệu bài giảng tổng hợp - ${c.className}`,
              content:
                'Thầy/cô gửi bộ slide bài giảng và tài liệu tóm tắt công thức trọng tâm cho học kỳ này. Các em tải về đọc trước mỗi buổi học nhé.',
              category: 'MATERIAL',
              isPinned: false,
              dayOffset: Math.max(c.startOffset + 18, -50),
              attachmentUrl: `https://glassic.software/materials/${c.classId.toLowerCase()}-handbook.pdf`,
            },
            {
              title: `Bài tập về nhà tuần này - ${c.className}`,
              content:
                'Hoàn thành bộ 15 câu hỏi trắc nghiệm và 3 bài tự luận ôn tập kiến thức trọng tâm. Hạn nộp trước buổi học kế tiếp.',
              category: 'ASSIGNMENT',
              isPinned: false,
              dayOffset: c.status === 'COMPLETED' ? -28 : -5,
              attachmentUrl: `https://glassic.software/assignments/${c.classId.toLowerCase()}-btvn.pdf`,
            },
          ];

    for (const ps of postSpecs) {
      const createdPost = await prisma.post.create({
        data: {
          title: ps.title,
          content: ps.content,
          category: ps.category,
          attachmentUrl: ps.attachmentUrl,
          isPinned: ps.isPinned,
          classId: c.classId,
          teacherId: c.homeroomTeacherId,
          createdAt: vnDateOffset(ps.dayOffset, 9, 0),
        },
      });
      totalPosts++;

      // Tạo PostClick rải theo từng tuần (đặc biệt dày cho 11A1 để ML có dữ liệu tương tác)
      for (const enr of classEnrollments) {
        const st = studentMap.get(enr.studentId);
        const prof = TIER_PROFILE[st.tier] || TIER_PROFILE.FAIR;
        const clickCount = c.classId === '11A1' ? prof.clicksPerPost * 3 : prof.clicksPerPost;
        for (let k = 0; k < clickCount; k++) {
          const clickDay = Math.min(-1, ps.dayOffset + 1 + k * 4);
          await prisma.postClick.create({
            data: {
              postId: createdPost.id,
              studentId: enr.studentId,
              actionType: k % 2 === 0 ? 'VIEW' : 'DOWNLOAD',
              createdAt: vnDateOffset(clickDay, 19, (k * 7) % 55),
            },
          });
          totalClicks++;
        }
      }
    }
  }

  // 7. Tạo Hóa đơn học phí VietQR — Đủ 4 trạng thái & Đủ 4 mức quá hạn!
  console.log('==> [7/7] Đang tạo Hóa đơn học phí VietQR (đủ PAID, PENDING_CONFIRMATION, UNPAID 4 mức hạn, CANCELLED)...');
  const BANK_INFO = {
    bankCode: 'MB',
    bankAccountNo: '091234567890',
    bankAccountName: 'TRUNG TAM GIAO DUC GLASSIC',
  };

  let invSeq = 1;
  const createInvoice = async ({
    studentId,
    classId,
    title,
    description,
    amount,
    dueOffset,
    status,
    submittedOffset = null,
    paidOffset = null,
    paymentNote = null,
  }) => {
    const code = `INV-202612-${String(invSeq++).padStart(4, '0')}`;
    const compact = code.replace(/-/g, '');
    await prisma.invoice.create({
      data: {
        invoiceCode: code,
        title,
        description,
        amount,
        dueDate: vnDateOffset(dueOffset, 23, 59),
        status,
        bankCode: BANK_INFO.bankCode,
        bankAccountNo: BANK_INFO.bankAccountNo,
        bankAccountName: BANK_INFO.bankAccountName,
        transferContent: `GLASSIC ${compact} ${studentId}`,
        paymentMethod: 'BANK_TRANSFER',
        paymentNote,
        studentSubmittedAt: submittedOffset !== null ? vnDateOffset(submittedOffset, 15, 20) : null,
        paidAt: paidOffset !== null ? vnDateOffset(paidOffset, 10, 30) : null,
        studentId,
        classId,
        createdAt: vnDateOffset(dueOffset - 10, 8, 30),
      },
    });
  };

  // A. 16 hóa đơn ĐÃ THANH TOÁN (PAID)
  const paidPairs = [
    ['HS01', '10A1', 1800000, 'Học phí Tháng 11/2026 - Lớp 10A1'],
    ['HS02', '10A1', 1800000, 'Học phí Tháng 11/2026 - Lớp 10A1'],
    ['HS03', '10A1', 1800000, 'Học phí Tháng 11/2026 - Lớp 10A1'],
    ['HS05', '10A2', 2200000, 'Học phí Tháng 11/2026 - Lớp 10A2'],
    ['HS06', '10A2', 2200000, 'Học phí Tháng 11/2026 - Lớp 10A2'],
    ['HS09', '10A3', 1650000, 'Học phí Tháng 11/2026 - Lớp 10A3'],
    ['HS10', '10A3', 1650000, 'Học phí Tháng 11/2026 - Lớp 10A3'],
    ['HS12', '11A1', 2400000, 'Học phí Tháng 11/2026 - Lớp 11A1'],
    ['HS13', '11A1', 2400000, 'Học phí Tháng 11/2026 - Lớp 11A1'],
    ['HS14', '11A1', 2400000, 'Học phí Tháng 11/2026 - Lớp 11A1'],
    ['HS19', '11A2', 1750000, 'Học phí Tháng 11/2026 - Lớp 11A2'],
    ['HS21', '11A3', 1600000, 'Học phí Tháng 11/2026 - Lớp 11A3'],
    ['HS25', '12A1', 2600000, 'Học phí Tháng 11/2026 - Lớp 12A1'],
    ['HS29', '12A2', 2800000, 'Học phí Tháng 11/2026 - Lớp 12A2'],
    ['HS31', '12A3', 3000000, 'Học phí Trọn khóa Hè 12A3'],
    ['HS32', '12A3', 3000000, 'Học phí Trọn khóa Hè 12A3'],
  ];
  for (const [sid, cid, amt, title] of paidPairs) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Thu học phí định kỳ hàng tháng bao gồm tài liệu học tập.',
      amount: amt,
      dueOffset: -18,
      status: 'PAID',
      submittedOffset: -20,
      paidOffset: -19,
      paymentNote: 'Đã chuyển khoản qua ứng dụng ngân hàng',
    });
  }

  // B. 6 hóa đơn CHỜ ADMIN XÁC NHẬN (PENDING_CONFIRMATION)
  const pendingPairs = [
    ['HS01', '10A1', 1800000, 'Học phí Tháng 12/2026 - Lớp 10A1', 'Phụ huynh em Gia Bảo đã CK qua Vietcombank'],
    ['HS06', '10A2', 2200000, 'Học phí Tháng 12/2026 - Lớp 10A2', 'Đã chuyển khoản MB Bank lúc 14:25'],
    ['HS12', '11A1', 2400000, 'Học phí Tháng 12/2026 - Lớp 11A1', 'Đã quét mã VietQR Techcombank'],
    ['HS21', '11A3', 1600000, 'Học phí Tháng 12/2026 - Lớp 11A3', 'Đã thanh toán đủ 1.600.000đ'],
    ['HS25', '12A1', 2600000, 'Học phí Tháng 12/2026 - Lớp 12A1', 'CK từ STK 1903xxxx - Nguyễn Tiến Đạt'],
    ['HS29', '12A2', 2800000, 'Học phí Tháng 12/2026 - Lớp 12A2', 'Đã CK VietQR BIDV'],
  ];
  for (const [sid, cid, amt, title, note] of pendingPairs) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Học phí tháng 12/2026. Vui lòng giữ nguyên nội dung chuyển khoản.',
      amount: amt,
      dueOffset: 3,
      status: 'PENDING_CONFIRMATION',
      submittedOffset: -1,
      paymentNote: note,
    });
  }

  // C. 8 hóa đơn CHƯA THANH TOÁN - CÒN HẠN (UNPAID, overdueDays = 0)
  const upcomingPairs = [
    ['HS02', '10A1', 1800000, 'Học phí Tháng 12/2026 - Lớp 10A1', 7],
    ['HS05', '10A2', 2200000, 'Học phí Tháng 12/2026 - Lớp 10A2', 6],
    ['HS10', '10A3', 1650000, 'Học phí Tháng 12/2026 - Lớp 10A3', 8],
    ['HS13', '11A1', 2400000, 'Học phí Tháng 12/2026 - Lớp 11A1', 5],
    ['HS19', '11A2', 1750000, 'Học phí Tháng 12/2026 - Lớp 11A2', 9],
    ['HS22', '11A3', 1600000, 'Học phí Tháng 12/2026 - Lớp 11A3', 7],
    ['HS26', '12A1', 2600000, 'Học phí Tháng 12/2026 - Lớp 12A1', 10],
    ['HS30', '12A2', 2800000, 'Học phí Tháng 12/2026 - Lớp 12A2', 6],
  ];
  for (const [sid, cid, amt, title, dueOff] of upcomingPairs) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Học phí tháng 12/2026 (thanh toán qua mã VietQR).',
      amount: amt,
      dueOffset: dueOff,
      status: 'UNPAID',
    });
  }

  // D. 3 hóa đơn QUÁ HẠN MỨC 1 (1 ngày -> Modal nhắc học sinh)
  const overdue1 = [
    ['HS04', '10A1', 1800000, 'Học phí Tháng 12/2026 - Lớp 10A1'],
    ['HS14', '11A1', 2400000, 'Học phí Tháng 12/2026 - Lớp 11A1'],
    ['HS27', '12A1', 2600000, 'Học phí Tháng 12/2026 - Lớp 12A1'],
  ];
  for (const [sid, cid, amt, title] of overdue1) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Hóa đơn học phí tháng 12/2026 (quá hạn 1 ngày).',
      amount: amt,
      dueOffset: -1,
      status: 'UNPAID',
    });
  }

  // E. 3 hóa đơn QUÁ HẠN MỨC 2 (2 ngày -> Cảnh báo Admin + Học sinh)
  const overdue2 = [
    ['HS07', '10A2', 2200000, 'Học phí Tháng 12/2026 - Lớp 10A2'],
    ['HS15', '11A1', 2400000, 'Học phí Tháng 12/2026 - Lớp 11A1'],
    ['HS23', '11A3', 1600000, 'Học phí Tháng 12/2026 - Lớp 11A3'],
  ];
  for (const [sid, cid, amt, title] of overdue2) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Hóa đơn học phí tháng 12/2026 (quá hạn ngày thứ 2).',
      amount: amt,
      dueOffset: -2,
      status: 'UNPAID',
    });
  }

  // F. 4 hóa đơn QUÁ HẠN MỨC 3 (4 - 6 ngày -> Cảnh báo nghiêm trọng trên Admin: +3/+7 ngày hoặc Cho nghỉ học)
  const overdue3 = [
    ['HS08', '10A2', 2200000, 'Học phí Tháng 12/2026 - Lớp 10A2', -4],
    ['HS16', '11A1', 2400000, 'Học phí Tháng 12/2026 - Lớp 11A1', -5],
    ['HS20', '11A2', 1750000, 'Học phí Tháng 12/2026 - Lớp 11A2', -4],
    ['HS28', '12A1', 2600000, 'Học phí Tháng 12/2026 - Lớp 12A1', -6],
  ];
  for (const [sid, cid, amt, title, dueOff] of overdue3) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Hóa đơn học phí quá hạn nghiêm trọng, cần gia hạn hoặc xử lý.',
      amount: amt,
      dueOffset: dueOff,
      status: 'UNPAID',
    });
  }

  // G. 3 hóa đơn ĐÃ HỦY (CANCELLED)
  const cancelledPairs = [
    ['HS05', '10A1', 1800000, 'Học phí Tháng 12/2026 - Lớp 10A1 (Hủy do chuyển lớp)'],
    ['HS35', '10A3', 1650000, 'Học phí Tháng 12/2026 - Lớp 10A3 (Hủy do thôi học)'],
    ['HS36', '11A2', 1750000, 'Học phí Tháng 12/2026 - Lớp 11A2 (Hủy do thôi học)'],
  ];
  for (const [sid, cid, amt, title] of cancelledPairs) {
    await createInvoice({
      studentId: sid,
      classId: cid,
      title,
      description: 'Hóa đơn đã được hủy theo quyết định chuyển lớp / bảo lưu.',
      amount: amt,
      dueOffset: -5,
      status: 'CANCELLED',
    });
  }

  console.log('\n====================================================');
  console.log('SEED DỮ LIỆU THỰC TẾ THÀNH CÔNG!');
  console.log({
    teachers: TEACHERS_DATA.length,
    classes: CLASSES_DATA.length,
    students: STUDENTS_DATA.length,
    enrollments: ENROLLMENTS_PLAN.length,
    schedules: totalSchedules,
    attendanceRecords: totalAttendance,
    grades: totalGrades,
    posts: totalPosts,
    postClicks: totalClicks,
    invoices: invSeq - 1,
    defaultPassword: 'Glassic@123',
  });
  console.log('====================================================');
}

main()
  .catch((e) => {
    console.error('LỖI SEED:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
