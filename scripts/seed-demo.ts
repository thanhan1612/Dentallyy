/**
 * Creates a fake "Demo Clinic" in the Appwrite project named by the environment.
 * Does not run unless SEED_DEMO_CONFIRM=yes. Never hard-codes a project or key.
 *
 *   SEED_DEMO_CONFIRM=yes npm run seed:demo
 */
import { config as loadEnv } from "dotenv";
import { Client, Databases, ID, Permission, Query, Role, Users } from "node-appwrite";

loadEnv({ path: ".env.local" });
loadEnv();

const DEMO_BRANCH = "Demo Clinic";
const DEFAULT_PASSWORD = "DemoClinic#2026";

const REQUIRED = [
  "APPWRITE_API_KEY",
  "NEXT_PUBLIC_APPWRITE_ENDPOINT",
  "NEXT_PUBLIC_APPWRITE_PROJECT_ID",
  "NEXT_PUBLIC_DATABASE_ID",
  "NEXT_PUBLIC_BRANCH_COLLECTION",
  "NEXT_PUBLIC_PATIENTS_COLLECTION",
  "NEXT_PUBLIC_STAFF_COLLECTION",
  "NEXT_PUBLIC_SERVICE_COLLECTION",
  "NEXT_PUBLIC_APPOINTMENT_COLLECTION",
  "NEXT_PUBLIC_TREATMENT_COLLECTION",
  "NEXT_PUBLIC_PAYMENT_COLLECTION",
  "NEXT_PUBLIC_INVENTORY_COLLECTION",
] as const;

function env(name: (typeof REQUIRED)[number]): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing ${name}. Copy .env.example and fill the Appwrite ids plus APPWRITE_API_KEY.`);
  }
  return value;
}

function isoDate(offsetDays: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 10);
}

const permissions = [
  Permission.read(Role.users()),
  Permission.update(Role.users()),
  Permission.delete(Role.users()),
];

async function main() {
  if (process.env.SEED_DEMO_CONFIRM !== "yes") {
    console.error("Refusing to write. Set SEED_DEMO_CONFIRM=yes when you mean to seed the project in your env.");
    process.exitCode = 1;
    return;
  }

  for (const name of REQUIRED) env(name);

  const endpoint = env("NEXT_PUBLIC_APPWRITE_ENDPOINT");
  const projectId = env("NEXT_PUBLIC_APPWRITE_PROJECT_ID");
  const databaseId = env("NEXT_PUBLIC_DATABASE_ID");
  const password = process.env.DEMO_USER_PASSWORD?.trim() || DEFAULT_PASSWORD;

  const client = new Client().setEndpoint(endpoint).setProject(projectId).setKey(env("APPWRITE_API_KEY"));
  const users = new Users(client);
  const databases = new Databases(client);

  const create = async (collectionId: string, data: Record<string, unknown>) => {
    const document = await databases.createDocument({
      databaseId,
      collectionId,
      documentId: ID.unique(),
      data,
      permissions,
    });
    return document.$id;
  };

  const accounts = [
    { email: "demo.super@dentallyy.test", name: "Demo Super Admin", label: "SADMIN", role: "super_admin", staff: false },
    { email: "demo.branch@dentallyy.test", name: "Phạm Quản Lý", label: "BADMIN", role: "branch_admin", staff: true },
    { email: "demo.doctor@dentallyy.test", name: "Nguyễn Khánh", label: "DOCTOR", role: "doctor", staff: true },
    { email: "demo.staff@dentallyy.test", name: "Lê Thu Hà", label: "STAFF", role: "staff", staff: true },
  ] as const;

  const userIds: Record<string, string> = {};
  for (const account of accounts) {
    let userId = "";
    try {
      const created = await users.create({
        userId: ID.unique(),
        email: account.email,
        password,
        name: account.name,
      });
      userId = created.$id;
      console.log(`Created user ${account.email}`);
    } catch (error) {
      const existing = await users.list({ queries: [Query.equal("email", [account.email])], total: false });
      userId = existing.users[0]?.$id ?? "";
      if (!userId) throw error;
      console.log(`Reusing user ${account.email}`);
    }
    await users.updateLabels({ userId, labels: [account.label] });
    userIds[account.role] = userId;
  }

  const branches = await databases.listDocuments({
    databaseId,
    collectionId: env("NEXT_PUBLIC_BRANCH_COLLECTION"),
    queries: [Query.equal("name", [DEMO_BRANCH]), Query.limit(1)],
  });
  if (branches.documents.length > 0) {
    console.log(`${DEMO_BRANCH} already exists (${branches.documents[0].$id}). Users were ensured; clinic documents were left as they are.`);
    console.log(`Demo password: ${password === DEFAULT_PASSWORD ? DEFAULT_PASSWORD : "(DEMO_USER_PASSWORD)"}`);
    return;
  }

  const branchId = await create(env("NEXT_PUBLIC_BRANCH_COLLECTION"), { name: DEMO_BRANCH });

  const staffRoles = accounts.filter((account) => account.staff);
  const staffIds: Record<string, string> = {};
  for (const [index, account] of staffRoles.entries()) {
    staffIds[account.role] = await create(env("NEXT_PUBLIC_STAFF_COLLECTION"), {
      id: userIds[account.role],
      name: account.name,
      lastName: "",
      branch: branchId,
      role: account.role,
      gender: index === 2 ? "Nữ" : "Nam",
      staff_email: account.email,
      staff_phone: `090200000${index + 1}`,
      staff_code: `NV${String(index + 1).padStart(3, "0")}`,
      specialty: account.role === "doctor" ? "Nha khoa tổng quát" : "",
      staff_description: "Tài khoản demo",
      active: true,
      salary: account.role === "doctor" ? 25000000 : 12000000,
    });
  }

  const doctorId = staffIds.doctor;

  const serviceDefs = [
    { name: "Khám tổng quát", duration: 30, cost: 200000 },
    { name: "Lấy cao răng", duration: 45, cost: 350000 },
    { name: "Trám răng", duration: 60, cost: 500000 },
    { name: "Nhổ răng", duration: 45, cost: 400000 },
    { name: "Tẩy trắng", duration: 90, cost: 1500000 },
  ];
  const serviceIds: string[] = [];
  for (const service of serviceDefs) {
    serviceIds.push(
      await create(env("NEXT_PUBLIC_SERVICE_COLLECTION"), {
        ...service,
        description: `${service.name} tại Demo Clinic`,
      })
    );
  }

  const patientDefs = [
    ["P001", "Nguyễn Văn An", "Nam", "0903000001", "an.nguyen@example.test", "new"],
    ["P002", "Trần Thị Bình", "Nữ", "0903000002", "binh.tran@example.test", "process"],
    ["P003", "Lê Hoàng Cường", "Nam", "0903000003", "cuong.le@example.test", "process"],
    ["P004", "Phạm Minh Dũng", "Nam", "0903000004", "dung.pham@example.test", "completed"],
    ["P005", "Võ Thị Hà", "Nữ", "0903000005", "ha.vo@example.test", "new"],
    ["P006", "Đặng Quốc Huy", "Nam", "0903000006", "huy.dang@example.test", "process"],
    ["P007", "Bùi Ngọc Lan", "Nữ", "0903000007", "lan.bui@example.test", "completed"],
    ["P008", "Hoàng Thu Mai", "Nữ", "0903000008", "mai.hoang@example.test", "new"],
  ] as const;
  const patientIds: string[] = [];
  for (const [index, patient] of patientDefs.entries()) {
    const [code, name, gender, phone, email, treatmentStatus] = patient;
    patientIds.push(
      await create(env("NEXT_PUBLIC_PATIENTS_COLLECTION"), {
        patient_code: code,
        name,
        gender,
        phone,
        email,
        address: `${10 + index} Đường Lê Lợi, Quận 1, TP. Hồ Chí Minh`,
        dob: `${1980 + index}-0${(index % 8) + 1}-15`,
        medical_history: index % 2 === 0 ? "Không" : "Viêm nướu đã điều trị",
        allergies: index === 3 ? "Penicillin" : "Không",
        isDeleted: false,
        branch: branchId,
        treatment_status: treatmentStatus,
      })
    );
  }

  const appointmentDefs = [
    { code: "APP01", day: 0, time: "08:00", patient: 0, service: 0, status: "waiting" },
    { code: "APP02", day: 0, time: "10:00", patient: 1, service: 2, status: "confirm" },
    { code: "APP03", day: 0, time: "14:00", patient: 2, service: 1, status: "cancel" },
    { code: "APP04", day: 1, time: "09:00", patient: 4, service: 4, status: "waiting" },
    { code: "APP05", day: 1, time: "15:00", patient: 5, service: 3, status: "confirm" },
    { code: "APP06", day: -7, time: "11:00", patient: 3, service: 2, status: "completed" },
  ];
  for (const appointment of appointmentDefs) {
    await create(env("NEXT_PUBLIC_APPOINTMENT_COLLECTION"), {
      appointment_code: appointment.code,
      appointment_date: isoDate(appointment.day),
      appointment_time_range: appointment.time,
      services: [serviceIds[appointment.service]],
      staffManagement: [doctorId],
      patients: patientIds[appointment.patient],
      status: appointment.status,
      notes: appointment.status === "cancel" ? "Bệnh nhân xin dời lịch" : "Lịch demo",
      branch: branchId,
    });
  }

  const treatmentDefs = [
    { code: "T001", patient: 1, service: 2, name: "Trám răng hàm dưới", status: "process", price: 500000 },
    { code: "T002", patient: 2, service: 1, name: "Lấy cao răng định kỳ", status: "process", price: 350000 },
    { code: "T003", patient: 3, service: 2, name: "Trám răng cửa", status: "completed", price: 500000 },
    { code: "T004", patient: 6, service: 4, name: "Tẩy trắng tại phòng", status: "completed", price: 1500000 },
  ];
  const treatmentIds: string[] = [];
  for (const treatment of treatmentDefs) {
    treatmentIds.push(
      await create(env("NEXT_PUBLIC_TREATMENT_COLLECTION"), {
        treatment_code: treatment.code,
        patients: patientIds[treatment.patient],
        patient_name: patientDefs[treatment.patient][1],
        staffManagement: [doctorId],
        services: serviceIds[treatment.service],
        treatment_name: treatment.name,
        start_date: isoDate(treatment.status === "completed" ? -10 : 0),
        status: treatment.status,
        price: treatment.price,
        treatment_description: "Kế hoạch demo, không phải hồ sơ thật",
        branch: branchId,
        isDeleted: false,
        amount: 1,
        promotion: 0,
      })
    );
  }

  await create(env("NEXT_PUBLIC_PAYMENT_COLLECTION"), {
    invoice_num: "PAY01",
    patients: patientIds[3],
    patient_name: patientDefs[3][1],
    treatment: treatmentIds[2],
    treatment_name: "Trám răng cửa",
    treatment_code: "T003",
    date: isoDate(-8),
    cost: 500000,
    status: "completed",
    branch: branchId,
    paid: [JSON.stringify({ paid_amount: 500000, notes: "Thanh toán đủ", date: isoDate(-8) })],
  });
  await create(env("NEXT_PUBLIC_PAYMENT_COLLECTION"), {
    invoice_num: "PAY02",
    patients: patientIds[6],
    patient_name: patientDefs[6][1],
    treatment: treatmentIds[3],
    treatment_name: "Tẩy trắng tại phòng",
    treatment_code: "T004",
    date: isoDate(-3),
    cost: 1500000,
    status: "debt",
    branch: branchId,
    paid: [JSON.stringify({ paid_amount: 500000, notes: "Đặt cọc", date: isoDate(-3) })],
  });
  await create(env("NEXT_PUBLIC_PAYMENT_COLLECTION"), {
    invoice_num: "PAY03",
    patients: patientIds[1],
    patient_name: patientDefs[1][1],
    treatment: treatmentIds[0],
    treatment_name: "Trám răng hàm dưới",
    treatment_code: "T001",
    date: isoDate(0),
    cost: 500000,
    status: "unpaid",
    branch: branchId,
  });

  const inventory = [
    { name: "Găng tay nitrile", sku_code: "SKU-GANG", category: "consumables", amount: 4, unit: "hộp", status: "sufficient" },
    { name: "Kim tiêm nha khoa", sku_code: "SKU-KIM", category: "consumables", amount: 6, unit: "cái", status: "low" },
    { name: "Amoxicillin 500mg", sku_code: "SKU-AMOX", category: "medicine", amount: 40, unit: "viên", status: "low" },
    { name: "Composite trám răng", sku_code: "SKU-COMP", category: "consumables", amount: 12, unit: "ống", status: "sufficient" },
    { name: "Khẩu trang y tế", sku_code: "SKU-MASK", category: "consumables", amount: 80, unit: "cái", status: "sufficient" },
  ];
  for (const [index, item] of inventory.entries()) {
    await create(env("NEXT_PUBLIC_INVENTORY_COLLECTION"), {
      ...item,
      provider: "Nhà cung cấp demo",
      price: 50000 + index * 20000,
      description: "Vật tư demo",
      expiration_date: isoDate(index === 2 ? 10 : 180),
    });
  }

  console.log(`Seeded ${DEMO_BRANCH} (${branchId}) on project ${projectId}.`);
  console.log("Demo logins (same password for every role):");
  for (const account of accounts) {
    console.log(`  ${account.role.padEnd(13)} ${account.email}`);
  }
  console.log(`Password: ${password}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("Seed failed:", message);
  process.exitCode = 1;
});
