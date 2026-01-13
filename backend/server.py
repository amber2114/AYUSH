from fastapi import FastAPI, APIRouter, HTTPException, Depends, UploadFile, File, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import jwt
from passlib.context import CryptContext
import PyPDF2
import io
from emergentintegrations.llm.chat import LlmChat, UserMessage
import json

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
security = HTTPBearer()
JWT_SECRET = os.environ['JWT_SECRET']
JWT_ALGORITHM = "HS256"
EMERGENT_LLM_KEY = os.environ['EMERGENT_LLM_KEY']

# Create the main app
app = FastAPI()
api_router = APIRouter(prefix="/api")

# ============= Models =============
class UserRole(str):
    STUDENT = "student"
    ADMIN = "admin"
    RECRUITER = "recruiter"

class UserSignup(BaseModel):
    email: EmailStr
    password: str
    name: str
    role: str = "student"

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    name: str
    role: str
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    resume_id: Optional[str] = None
    skills: List[str] = []
    readiness_score: float = 0.0

class Company(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    logo: str
    roles: List[str]
    dna: Dict[str, float]  # {"DSA": 40, "Projects": 30, ...}
    readiness_threshold: float
    required_skills: List[str]
    description: str

class Resume(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    filename: str
    extracted_text: str
    skills: List[str]
    ats_score: float
    uploaded_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class Application(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    company_id: str
    status: str  # applied, under_review, shortlisted, rejected
    readiness_score: float
    feedback: Optional[str] = None
    applied_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class RoadmapWeek(BaseModel):
    week_number: int
    skills: List[str]
    resources: List[str]
    tasks: List[str]
    completed: bool = False

class Roadmap(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    company_id: str
    weeks: List[RoadmapWeek]
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MockInterview(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    company_id: str
    questions: List[Dict[str, str]]
    answers: List[Dict[str, Any]]
    score: float
    feedback: str
    completed_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class SkillProgress(BaseModel):
    skill: str
    current_level: float
    target_level: float

# ============= Helper Functions =============
def hash_password(password: str) -> str:
    return pwd_context.hash(password)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    return pwd_context.verify(plain_password, hashed_password)

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(days=7)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        return User(**user)
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except Exception as e:
        raise HTTPException(status_code=401, detail="Invalid token")

def extract_text_from_pdf(file_content: bytes) -> str:
    try:
        pdf_file = io.BytesIO(file_content)
        pdf_reader = PyPDF2.PdfReader(pdf_file)
        text = ""
        for page in pdf_reader.pages:
            text += page.extract_text()
        return text
    except Exception as e:
        logging.error(f"Error extracting PDF: {e}")
        return ""

async def analyze_resume_with_ai(text: str) -> Dict[str, Any]:
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are an expert ATS system and resume analyzer. Extract skills and provide scores."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Analyze this resume and return ONLY a valid JSON object with this exact structure:
{{
  "skills": ["skill1", "skill2", ...],
  "ats_score": 75.5,
  "analysis": "Brief analysis"
}}

Resume text:
{text[:3000]}

Return ONLY the JSON object, no other text."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        # Parse JSON from response
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str.split("```json")[1].split("```")[0].strip()
        elif json_str.startswith("```"):
            json_str = json_str.split("```")[1].split("```")[0].strip()
        
        result = json.loads(json_str)
        return result
    except Exception as e:
        logging.error(f"AI analysis error: {e}")
        # Fallback to simple keyword extraction
        skills_list = ["Python", "Java", "JavaScript", "React", "Node.js", "SQL", "MongoDB", 
                      "DSA", "System Design", "Communication", "Leadership"]
        found_skills = [skill for skill in skills_list if skill.lower() in text.lower()]
        return {
            "skills": found_skills,
            "ats_score": min(len(found_skills) * 10, 100),
            "analysis": "Basic keyword extraction"
        }

async def generate_feedback_with_ai(user_skills: List[str], company_dna: Dict[str, float], 
                                   readiness_score: float, company_name: str) -> str:
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a placement counselor providing constructive feedback."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Generate transparent, actionable feedback for a student who applied to {company_name}.

Student's skills: {', '.join(user_skills)}
Company DNA requirements: {json.dumps(company_dna)}
Student's readiness score: {readiness_score}%

Provide:
1. Why they weren't shortlisted (specific gaps)
2. Recommended actions (3-4 concrete steps)
3. Estimated time to improve

Keep it encouraging but honest. Max 200 words."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        return response
    except Exception as e:
        logging.error(f"Feedback generation error: {e}")
        return f"Your readiness score ({readiness_score}%) is below the threshold. Focus on improving skills in {', '.join(list(company_dna.keys())[:3])}."

async def generate_roadmap_with_ai(user_skills: List[str], company_dna: Dict[str, float], 
                                  company_name: str) -> List[RoadmapWeek]:
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=str(uuid.uuid4()),
            system_message="You are a career coach creating personalized learning roadmaps."
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""Create a 6-week preparation roadmap for {company_name}.

Student's current skills: {', '.join(user_skills)}
Company requirements: {json.dumps(company_dna)}

Return ONLY a JSON array with 6 objects, each having:
{{
  "week_number": 1,
  "skills": ["skill1", "skill2"],
  "resources": ["resource1", "resource2"],
  "tasks": ["task1", "task2"],
  "completed": false
}}

Return ONLY the JSON array, no other text."""
        
        message = UserMessage(text=prompt)
        response = await chat.send_message(message)
        
        json_str = response.strip()
        if json_str.startswith("```json"):
            json_str = json_str.split("```json")[1].split("```")[0].strip()
        elif json_str.startswith("```"):
            json_str = json_str.split("```")[1].split("```")[0].strip()
        
        weeks_data = json.loads(json_str)
        return [RoadmapWeek(**week) for week in weeks_data]
    except Exception as e:
        logging.error(f"Roadmap generation error: {e}")
        # Fallback roadmap
        return [
            RoadmapWeek(
                week_number=i+1,
                skills=["Practice coding", "System design"],
                resources=["LeetCode", "GeeksforGeeks"],
                tasks=["Solve 20 problems", "Read system design articles"],
                completed=False
            ) for i in range(6)
        ]

# ============= Auth Routes =============
@api_router.post("/auth/signup")
async def signup(user_data: UserSignup):
    existing = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = User(
        email=user_data.email,
        name=user_data.name,
        role=user_data.role
    )
    
    user_dict = user.model_dump()
    user_dict["password"] = hash_password(user_data.password)
    user_dict["created_at"] = user_dict["created_at"].isoformat()
    
    await db.users.insert_one(user_dict)
    
    token = create_token(user.id, user.email, user.role)
    return {"token": token, "user": user.model_dump()}

@api_router.post("/auth/login")
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    token = create_token(user["id"], user["email"], user["role"])
    user_data = User(**user)
    return {"token": token, "user": user_data.model_dump()}

@api_router.get("/auth/me")
async def get_me(current_user: User = Depends(get_current_user)):
    return current_user

# ============= Company Routes =============
@api_router.get("/companies")
async def get_companies(current_user: User = Depends(get_current_user)):
    companies = await db.companies.find({}, {"_id": 0}).to_list(100)
    return companies

@api_router.get("/companies/{company_id}")
async def get_company(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return company

@api_router.get("/companies/{company_id}/match")
async def get_company_match(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    user_skills = set(current_user.skills)
    required_skills = set(company["required_skills"])
    
    if not required_skills:
        match_score = 50
    else:
        matched = len(user_skills.intersection(required_skills))
        match_score = (matched / len(required_skills)) * 100
    
    skill_gaps = list(required_skills - user_skills)
    
    return {
        "match_score": round(match_score, 1),
        "matched_skills": list(user_skills.intersection(required_skills)),
        "skill_gaps": skill_gaps
    }

# ============= Resume Routes =============
@api_router.post("/resume/upload")
async def upload_resume(file: UploadFile = File(...), current_user: User = Depends(get_current_user)):
    if not file.filename.endswith(('.pdf', '.PDF')):
        raise HTTPException(status_code=400, detail="Only PDF files are supported")
    
    content = await file.read()
    text = extract_text_from_pdf(content)
    
    if not text:
        raise HTTPException(status_code=400, detail="Could not extract text from PDF")
    
    # Analyze with AI
    analysis = await analyze_resume_with_ai(text)
    
    resume = Resume(
        user_id=current_user.id,
        filename=file.filename,
        extracted_text=text[:5000],  # Store first 5000 chars
        skills=analysis["skills"],
        ats_score=analysis["ats_score"]
    )
    
    resume_dict = resume.model_dump()
    resume_dict["uploaded_at"] = resume_dict["uploaded_at"].isoformat()
    
    await db.resumes.insert_one(resume_dict)
    
    # Update user
    await db.users.update_one(
        {"id": current_user.id},
        {"$set": {"resume_id": resume.id, "skills": analysis["skills"]}}
    )
    
    return resume.model_dump()

@api_router.get("/resume/my")
async def get_my_resume(current_user: User = Depends(get_current_user)):
    if not current_user.resume_id:
        raise HTTPException(status_code=404, detail="No resume uploaded")
    
    resume = await db.resumes.find_one({"id": current_user.resume_id}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    
    return resume

# ============= Application Routes =============
@api_router.post("/applications")
async def create_application(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Check if already applied
    existing = await db.applications.find_one(
        {"user_id": current_user.id, "company_id": company_id},
        {"_id": 0}
    )
    if existing:
        raise HTTPException(status_code=400, detail="Already applied to this company")
    
    # Calculate readiness score based on company DNA
    user_skills = set(current_user.skills)
    required_skills = set(company["required_skills"])
    
    if required_skills:
        matched = len(user_skills.intersection(required_skills))
        readiness_score = (matched / len(required_skills)) * 100
    else:
        readiness_score = 50
    
    # Determine status
    threshold = company["readiness_threshold"]
    if readiness_score >= threshold:
        status = "shortlisted"
        feedback = None
    elif readiness_score >= threshold - 20:
        status = "under_review"
        feedback = None
    else:
        status = "rejected"
        feedback = await generate_feedback_with_ai(
            current_user.skills,
            company["dna"],
            readiness_score,
            company["name"]
        )
    
    application = Application(
        user_id=current_user.id,
        company_id=company_id,
        status=status,
        readiness_score=readiness_score,
        feedback=feedback
    )
    
    app_dict = application.model_dump()
    app_dict["applied_at"] = app_dict["applied_at"].isoformat()
    
    await db.applications.insert_one(app_dict)
    
    return application.model_dump()

@api_router.get("/applications/my")
async def get_my_applications(current_user: User = Depends(get_current_user)):
    applications = await db.applications.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).to_list(100)
    
    # Get company details for each application
    for app in applications:
        company = await db.companies.find_one({"id": app["company_id"]}, {"_id": 0})
        if company:
            app["company"] = company
    
    return applications

@api_router.get("/applications/{application_id}")
async def get_application(application_id: str, current_user: User = Depends(get_current_user)):
    app = await db.applications.find_one(
        {"id": application_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")
    
    company = await db.companies.find_one({"id": app["company_id"]}, {"_id": 0})
    if company:
        app["company"] = company
    
    return app

# ============= Roadmap Routes =============
@api_router.post("/roadmaps/generate")
async def generate_roadmap(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Check if roadmap already exists
    existing = await db.roadmaps.find_one(
        {"user_id": current_user.id, "company_id": company_id},
        {"_id": 0}
    )
    if existing:
        return existing
    
    weeks = await generate_roadmap_with_ai(
        current_user.skills,
        company["dna"],
        company["name"]
    )
    
    roadmap = Roadmap(
        user_id=current_user.id,
        company_id=company_id,
        weeks=[week.model_dump() for week in weeks]
    )
    
    roadmap_dict = roadmap.model_dump()
    roadmap_dict["created_at"] = roadmap_dict["created_at"].isoformat()
    
    await db.roadmaps.insert_one(roadmap_dict)
    
    return roadmap_dict

@api_router.get("/roadmaps/my")
async def get_my_roadmaps(current_user: User = Depends(get_current_user)):
    roadmaps = await db.roadmaps.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).to_list(100)
    
    for roadmap in roadmaps:
        company = await db.companies.find_one({"id": roadmap["company_id"]}, {"_id": 0})
        if company:
            roadmap["company"] = company
    
    return roadmaps

@api_router.put("/roadmaps/{roadmap_id}/progress")
async def update_roadmap_progress(
    roadmap_id: str,
    week_number: int,
    completed: bool,
    current_user: User = Depends(get_current_user)
):
    roadmap = await db.roadmaps.find_one(
        {"id": roadmap_id, "user_id": current_user.id},
        {"_id": 0}
    )
    if not roadmap:
        raise HTTPException(status_code=404, detail="Roadmap not found")
    
    # Update the specific week
    for week in roadmap["weeks"]:
        if week["week_number"] == week_number:
            week["completed"] = completed
            break
    
    await db.roadmaps.update_one(
        {"id": roadmap_id},
        {"$set": {"weeks": roadmap["weeks"]}}
    )
    
    return {"success": True}

# ============= Mock Interview Routes =============
@api_router.get("/interviews/{company_id}/questions")
async def get_interview_questions(company_id: str, current_user: User = Depends(get_current_user)):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Generate questions based on company DNA
    questions = [
        {"id": "1", "question": f"Explain a challenging project you've worked on relevant to {company['name']}."},
        {"id": "2", "question": "What are your strongest technical skills and how have you applied them?"},
        {"id": "3", "question": f"Why do you want to work at {company['name']}?"},
        {"id": "4", "question": "Describe a situation where you had to learn a new technology quickly."},
        {"id": "5", "question": "How do you approach problem-solving in high-pressure situations?"}
    ]
    
    return {"questions": questions, "company": company}

@api_router.post("/interviews/submit")
async def submit_interview(
    company_id: str,
    answers: List[Dict[str, str]],
    current_user: User = Depends(get_current_user)
):
    company = await db.companies.find_one({"id": company_id}, {"_id": 0})
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    
    # Simple scoring based on answer length and keywords
    total_score = 0
    for answer in answers:
        answer_text = answer.get("answer", "")
        score = min(len(answer_text.split()) / 50 * 20, 20)  # Max 20 points per question
        total_score += score
    
    interview = MockInterview(
        user_id=current_user.id,
        company_id=company_id,
        questions=[],
        answers=answers,
        score=total_score,
        feedback=f"Your interview score is {total_score}/100. {'Excellent!' if total_score > 70 else 'Good effort! Practice more detailed responses.'}"
    )
    
    interview_dict = interview.model_dump()
    interview_dict["completed_at"] = interview_dict["completed_at"].isoformat()
    
    await db.interviews.insert_one(interview_dict)
    
    return interview_dict

@api_router.get("/interviews/history")
async def get_interview_history(current_user: User = Depends(get_current_user)):
    interviews = await db.interviews.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).to_list(100)
    
    for interview in interviews:
        company = await db.companies.find_one({"id": interview["company_id"]}, {"_id": 0})
        if company:
            interview["company"] = company
    
    return interviews

# ============= Analytics Routes =============
@api_router.get("/analytics/readiness")
async def get_readiness_score(current_user: User = Depends(get_current_user)):
    # Calculate readiness based on multiple factors
    resume_score = 0
    if current_user.resume_id:
        resume = await db.resumes.find_one({"id": current_user.resume_id}, {"_id": 0})
        if resume:
            resume_score = resume["ats_score"]
    
    # Skill completeness (out of 15 common skills)
    skill_score = min(len(current_user.skills) / 15 * 100, 100)
    
    # Interview performance
    interviews = await db.interviews.find({"user_id": current_user.id}, {"_id": 0}).to_list(10)
    interview_score = 0
    if interviews:
        interview_score = sum(i["score"] for i in interviews) / len(interviews)
    
    overall_score = (resume_score * 0.4 + skill_score * 0.3 + interview_score * 0.3)
    
    return {
        "overall_score": round(overall_score, 1),
        "resume_score": round(resume_score, 1),
        "skill_score": round(skill_score, 1),
        "interview_score": round(interview_score, 1),
        "breakdown": {
            "Resume Quality": resume_score,
            "Skill Completeness": skill_score,
            "Interview Performance": interview_score
        }
    }

@api_router.get("/analytics/progress")
async def get_progress(current_user: User = Depends(get_current_user)):
    # Get application history for timeline
    applications = await db.applications.find(
        {"user_id": current_user.id},
        {"_id": 0}
    ).sort("applied_at", 1).to_list(100)
    
    progress_data = []
    for i, app in enumerate(applications):
        progress_data.append({
            "date": app["applied_at"],
            "score": app["readiness_score"]
        })
    
    return {"progress": progress_data}

@api_router.get("/analytics/skills")
async def get_skills_analysis(current_user: User = Depends(get_current_user)):
    # Get all companies and calculate average requirements
    companies = await db.companies.find({}, {"_id": 0}).to_list(100)
    
    all_required_skills = {}
    for company in companies:
        for skill in company.get("required_skills", []):
            all_required_skills[skill] = all_required_skills.get(skill, 0) + 1
    
    # Compare with user skills
    skill_analysis = []
    for skill, count in all_required_skills.items():
        current_level = 80 if skill in current_user.skills else 20
        skill_analysis.append({
            "skill": skill,
            "current_level": current_level,
            "target_level": 90,
            "demand": count
        })
    
    return {"skills": skill_analysis[:8]}  # Top 8 skills

# ============= Seed Data Route =============
@api_router.post("/seed")
async def seed_data():
    # Check if already seeded
    existing = await db.companies.find_one({"name": "Google"}, {"_id": 0})
    if existing:
        return {"message": "Data already seeded"}
    
    companies_data = [
        {
            "id": "google-001",
            "name": "Google",
            "logo": "https://www.google.com/images/branding/googlelogo/2x/googlelogo_color_272x92dp.png",
            "roles": ["SDE", "SRE"],
            "dna": {"DSA": 45, "System Design": 30, "Projects": 15, "Communication": 10},
            "readiness_threshold": 75,
            "required_skills": ["Python", "Java", "DSA", "System Design", "Algorithms"],
            "description": "Leading tech company focused on search, cloud, and AI technologies."
        },
        {
            "id": "amazon-001",
            "name": "Amazon",
            "logo": "https://upload.wikimedia.org/wikipedia/commons/a/a9/Amazon_logo.svg",
            "roles": ["SDE", "Data Engineer"],
            "dna": {"DSA": 40, "System Design": 35, "Projects": 20, "Leadership": 5},
            "readiness_threshold": 70,
            "required_skills": ["Java", "C++", "DSA", "System Design", "AWS"],
            "description": "E-commerce and cloud computing leader with global scale systems."
        },
        {
            "id": "microsoft-001",
            "name": "Microsoft",
            "logo": "https://upload.wikimedia.org/wikipedia/commons/9/96/Microsoft_logo_%282012%29.svg",
            "roles": ["SDE", "Cloud Engineer"],
            "dna": {"DSA": 35, "System Design": 30, "Projects": 25, "Communication": 10},
            "readiness_threshold": 70,
            "required_skills": ["C#", "Python", "Azure", "DSA", ".NET"],
            "description": "Software and cloud services company with diverse product portfolio."
        },
        {
            "id": "flipkart-001",
            "name": "Flipkart",
            "logo": "https://upload.wikimedia.org/wikipedia/en/7/7a/Flipkart_logo.svg",
            "roles": ["Full Stack Developer"],
            "dna": {"Full Stack Projects": 40, "DSA": 30, "Communication": 20, "GPA": 10},
            "readiness_threshold": 65,
            "required_skills": ["JavaScript", "React", "Node.js", "MongoDB", "DSA"],
            "description": "India's leading e-commerce platform with modern tech stack."
        },
        {
            "id": "tcs-001",
            "name": "TCS",
            "logo": "https://upload.wikimedia.org/wikipedia/commons/b/b1/Tata_Consultancy_Services_Logo.svg",
            "roles": ["Associate Consultant"],
            "dna": {"Communication": 40, "Basic Coding": 30, "Aptitude": 20, "GPA": 10},
            "readiness_threshold": 60,
            "required_skills": ["Java", "SQL", "Communication", "Problem Solving"],
            "description": "Global IT services and consulting company."
        },
        {
            "id": "startup-xyz",
            "name": "Startup XYZ",
            "logo": "https://via.placeholder.com/200x80/6366f1/ffffff?text=Startup+XYZ",
            "roles": ["Frontend Developer"],
            "dna": {"React Projects": 50, "UI/UX": 25, "Communication": 15, "DSA": 10},
            "readiness_threshold": 55,
            "required_skills": ["React", "JavaScript", "CSS", "HTML", "Tailwind"],
            "description": "Fast-growing startup building modern web applications."
        }
    ]
    
    await db.companies.insert_many(companies_data)
    
    return {"message": "Seed data created successfully", "companies": len(companies_data)}

# Include router
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()