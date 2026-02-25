import random
import asyncio
import aiohttp
import json

# ==========================================
# ⚙️ CONFIGURATION
# ==========================================
# เปลี่ยน URL ให้ตรงกับ Endpoint ของคุณ
API_URL = "http://localhost:3300/api/v1/job-posts"
# ใส่ Token ของ User ที่อยู่ในบริษัทแล้ว
BEARER_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIzMmY0ODYwMS1jOTRmLTQyNzctOGUzYi0xY2U1YzcwZWI2NTIiLCJlbWFpbCI6ImVtcGxveWVyMkBhZG1pbi5hZG1pbiIsInJvbGUiOiJFTVBMT1lFUiIsImlhdCI6MTc3MTQ5OTIzMywiZXhwIjoxNzcxNTg1NjMzfQ.wNDYcdmF5OZtt0DRixA5xX4Em31u5D6sgwKJgSXx6I4"

HEADERS = {
    "Authorization": f"Bearer {BEARER_TOKEN}",
    "Content-Type": "application/json"
}

# ==========================================
# 📊 MOCK DATA POOLS
# ==========================================
IT_TITLES = [
    "Frontend Developer", "Backend Engineer", "Fullstack Developer",
    "DevOps Engineer", "Data Scientist", "System Analyst",
    "QA Automation Tester", "Mobile Developer (iOS/Android)",
    "Cloud Architect", "UX/UI Designer", "Security Analyst"
]

OTHER_CATEGORIES = [
    'Sales & Business Development', 'Marketing & Advertising', 'Accounting & Finance',
    'Engineering', 'Human Resources (HR)', 'Administrative & Operations',
    'Customer Service & Support', 'Design, Arts & Media', 'Logistics & Supply Chain',
    'Manufacturing & Production', 'Healthcare & Medical', 'Education & Training'
]

OTHER_TITLES = {
    'Sales & Business Development': ["Sales Executive", "Business Development Manager"],
    'Marketing & Advertising': ["Digital Marketing Specialist", "SEO/SEM Specialist"],
    'Accounting & Finance': ["Senior Accountant", "Financial Analyst"],
    'Engineering': ["Civil Engineer", "Mechanical Engineer"],
    'Human Resources (HR)': ["HR Generalist", "Recruitment Specialist"],
    'Administrative & Operations': ["Admin Assistant", "Operations Manager"],
    'Customer Service & Support': ["Customer Service Representative", "Helpdesk Support"],
    'Design, Arts & Media': ["Graphic Designer", "Video Editor"],
    'Logistics & Supply Chain': ["Logistics Coordinator", "Warehouse Supervisor"],
    'Manufacturing & Production': ["Production Supervisor", "QC Engineer"],
    'Healthcare & Medical': ["Registered Nurse", "Pharmacist"],
    'Education & Training': ["English Teacher", "Corporate Trainer"]
}

WORKPLACE_TYPES = ["ON_SITE", "HYBRID", "REMOTE"]
EMPLOYMENT_TYPES = ["Full-time", "Part-time", "Contract", "Freelance"]
EXPERIENCE_LEVELS = ["Junior", "Mid-Level", "Senior", "Lead", "Manager"]
DEGREE_LEVELS = ["High School", "Vocational Certificate",
                 "Bachelor Degree", "Master Degree", "PhD"]
LOCATIONS = [
    {"city": "Bangkok", "province": "Bangkok", "country": "Thailand"},
    {"city": "Chiang Mai", "province": "Chiang Mai", "country": "Thailand"},
    {"city": "Phuket", "province": "Phuket", "country": "Thailand"},
    {"city": "Khon Kaen", "province": "Khon Kaen", "country": "Thailand"}
]
IT_SKILLS = ["JavaScript", "TypeScript", "Python", "Go",
             "React", "Node.js", "Docker", "AWS", "Figma", "SQL"]
GENERAL_SKILLS = ["Communication", "Leadership", "Problem Solving",
                  "Microsoft Office", "Project Management", "English Proficiency"]

# ==========================================
# 🛠️ GENERATOR FUNCTION
# ==========================================


def generate_job_post(is_it_category=True):
    # 1. ข้อมูลพื้นฐาน (บังคับ)
    if is_it_category:
        category = "Information Technology (IT)"
        title = random.choice(IT_TITLES)
        skills_pool = IT_SKILLS
    else:
        category = random.choice(OTHER_CATEGORIES)
        title = random.choice(OTHER_TITLES[category])
        skills_pool = GENERAL_SKILLS

    job = {
        "title": f"{title} (Mock)",
        "description": f"เรากำลังมองหา {title} มาร่วมทีม \nนี่คือประกาศงานจำลองเพื่อทดสอบระบบ...",
        "workplaceType": random.choice(WORKPLACE_TYPES),
        "category": category
    }

    # 2. สุ่มเว้นว่าง Field (ทดสอบ Optional Fields)

    # - เงินเดือน (สุ่มให้มีหรือไม่มี)
    if random.random() > 0.3:  # 70% มีเงินเดือน
        base_salary = random.randint(15000, 80000)
        job["salaryMin"] = base_salary
        job["salaryMax"] = base_salary + random.randint(10000, 30000)
        job["currency"] = "THB"

    # - สถานที่ (สุ่มส่ง Object หรือไม่ส่งเลย)
    if random.random() > 0.2:  # 80% ระบุสถานที่
        loc = random.choice(LOCATIONS).copy()
        # สุ่มเอา city หรือ province ออกบ้างเพื่อทดสอบ
        if random.random() > 0.5:
            loc.pop("city", None)
        job["location"] = loc

    # - ประเภทการจ้างงาน และ ระดับประสบการณ์
    if random.random() > 0.1:
        job["employmentType"] = random.choice(EMPLOYMENT_TYPES)
    if random.random() > 0.1:
        job["experienceLevel"] = random.choice(EXPERIENCE_LEVELS)

    # - ทักษะที่ต้องการ (สุ่มหยิบมา 2-4 ทักษะ)
    if random.random() > 0.2:
        job["skills"] = random.sample(skills_pool, random.randint(2, 4))

    # - เงื่อนไขการศึกษา (สุ่มให้มีหรือไม่มี, สุ่มระดับการศึกษา)
    if random.random() > 0.3:  # 70% มีเงื่อนไขการศึกษา
        edu_reqs = []
        num_reqs = random.randint(1, 2)
        for _ in range(num_reqs):
            edu = {
                "degreeLevel": random.choice(DEGREE_LEVELS),
                "isOptional": random.choice([True, False])
            }
            # สุ่มใส่สาขาวิชา
            if random.random() > 0.5:
                edu["fieldOfStudy"] = "Computer Science" if is_it_category else "Business Administration"
            edu_reqs.append(edu)

        job["educationRequirements"] = edu_reqs

    return job

# ==========================================
# 🚀 API REQUEST FUNCTION
# ==========================================


# 1. เพิ่มตัวแปร sem รับมาจาก main()
async def create_job(session, index, job_data, sem):
    async with sem:  # 👈 2. ใช้ Semaphore ควบคุมไม่ให้ทำงานพร้อมกันเกินจำนวนที่กำหนด
        try:
            async with session.post(API_URL, json=job_data, headers=HEADERS) as response:
                status = response.status
                response_text = await response.text()
                if status in [200, 201]:
                    print(
                        f"✅ [Job #{index:02d}] สร้างสำเร็จ: {job_data['title']}")
                else:
                    print(
                        f"❌ [Job #{index:02d}] ล้มเหลว (Status {status}) - {response_text}")
        except Exception as e:
            print(f"⚠️ [Job #{index:02d}] Error: {str(e)}")

# ==========================================
# 🎯 MAIN EXECUTION
# ==========================================


async def main():
    print("🌱 กำลังสร้างข้อมูลจำลอง 60 ประกาศงาน...")

    jobs_to_create = []

    # สร้าง IT 30 งาน
    for _ in range(30):
        jobs_to_create.append(generate_job_post(is_it_category=True))

    # สร้าง Category อื่นๆ กระจายกัน 30 งาน (หมายเหตุ: ในโค้ดเดิมคุณพิมพ์ range(0) ไว้ ผมแก้กลับเป็น 30 ให้นะครับ)
    for _ in range(30):
        jobs_to_create.append(generate_job_post(is_it_category=False))

    # สลับลำดับข้อมูลให้มันคละกัน
    random.shuffle(jobs_to_create)

    # สร้าง Semaphore จำกัดการยิงพร้อมกันแค่ 5 Request
    sem = asyncio.Semaphore(5)

    # ส่ง API แบบ Parallel โดยมีการควบคุมปริมาณ
    async with aiohttp.ClientSession() as session:
        tasks = [
            # 👈 ส่ง sem เข้าไปถูกต้องแล้ว
            create_job(session, index + 1, job_data, sem)
            for index, job_data in enumerate(jobs_to_create)
        ]
        await asyncio.gather(*tasks)

    print("🎉 ดำเนินการส่งข้อมูลทั้งหมดเรียบร้อยแล้ว!")

    # แสดงตัวอย่างข้อมูลที่สร้างขึ้น 1 รายการ
    print("\n🔍 ตัวอย่างข้อมูลที่ถูกสร้าง:")
    print(json.dumps(generate_job_post(is_it_category=True),
          indent=2, ensure_ascii=False))

if __name__ == "__main__":
    # รองรับการรันบน Windows (ป้องกัน Error ProactorEventLoop)
    import sys
    if sys.platform == 'win32':
        asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

    asyncio.run(main())
