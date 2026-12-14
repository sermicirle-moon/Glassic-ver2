import json
from pathlib import Path
from typing import Optional
import numpy as np
import pandas as pd
import xgboost as xgb
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "xgboost_week12_33feat.json"
META_PATH = BASE_DIR / "models" / "xgboost_week12_33feat_metadata.json"

app = FastAPI(title="Glassic Student Risk Prediction API")

# Nạp model và ngưỡng tối ưu từ metadata lúc khởi động
model = xgb.XGBClassifier()
if not MODEL_PATH.exists():
    raise RuntimeError(f"Không tìm thấy file model tại {MODEL_PATH}. Hãy chạy 03_train_xgboost_week12.py trước.")
model.load_model(str(MODEL_PATH))

OPTIMAL_THRESHOLD = 0.440
if META_PATH.exists():
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)
        OPTIMAL_THRESHOLD = float(meta.get("optimal_threshold_oof_train", 0.440))

EXACT_33_FEATURES = [
    "gender", "region", "highest_education", "imd_band", "age_band",
    "num_of_prev_attempts", "studied_credits", "disability",
    "date_registration", "missing_registration_date",
    "week_1_clicks", "week_2_clicks", "week_3_clicks", "week_4_clicks",
    "week_5_clicks", "week_6_clicks", "week_7_clicks", "week_8_clicks",
    "week_9_clicks", "week_10_clicks", "week_11_clicks", "week_12_clicks",
    "total_clicks", "active_weeks", "avg_clicks_active_week",
    "expected_assessment_count", "due_submission_count",
    "late_submission_count", "avg_days_late", "weighted_average_score",
    "missing_submission_count", "submission_rate", "late_submission_rate"
]


class StudentInput(BaseModel):
    studentId: str
    gender: Optional[str] = None                  # "Nam" / "Nữ" / "M" / "F"
    ageBand: Optional[int] = 0                    # 0: <35 tuổi
    dateRegistration: Optional[float] = 0.0
    weeklyClicks: list[Optional[float]]
    clickScaleFactor: Optional[float] = 15.0      # Hệ số quy đổi từ click Glassic sang thang OULAD
    weightedAverageScore: Optional[float] = None  # Thang 0 - 100 (đã nhân 10 từ thang 10)
    expectedAssessmentCount: int = 0
    dueSubmissionCount: int = 0
    lateSubmissionCount: int = 0
    avgDaysLate: Optional[float] = None
    # Cho phép truyền trực tiếp 4 cột đặc thù nếu test bằng dữ liệu gốc OULAD
    region: Optional[str] = "Missing"
    highestEducation: Optional[float] = None
    imdBand: Optional[float] = None
    studiedCredits: Optional[float] = None
    numOfPrevAttempts: int = 0
    disability: Optional[str] = "N"


class PredictBatchRequest(BaseModel):
    students: list[StudentInput]


def map_gender(raw: Optional[str]) -> str:
    if not raw:
        return "Missing"
    val = raw.strip().lower()
    if val in ("nam", "m", "male"):
        return "M"
    if val in ("nữ", "nu", "f", "female"):
        return "F"
    return "Missing"


def build_feature_dataframe(students: list[StudentInput]) -> pd.DataFrame:
    rows = []
    for s in students:
        # Đảm bảo đủ 12 tuần (nếu lớp chưa học đủ 12 tuần thì phần còn lại để NaN)
        raw_weeks = list(s.weeklyClicks[:12])
        while len(raw_weeks) < 12:
            raw_weeks.append(np.nan)

        scaled_weeks = [
            (float(w) * float(s.clickScaleFactor) if w is not None and not np.isnan(w) else np.nan)
            for w in raw_weeks
        ]

        valid_weeks = [w for w in scaled_weeks if not np.isnan(w)]
        total_clicks = float(sum(valid_weeks)) if valid_weeks else 0.0
        active_weeks = int(sum(1 for w in valid_weeks if w > 0))
        avg_clicks_active = (total_clicks / active_weeks) if active_weeks > 0 else np.nan

        expected_cnt = max(int(s.expectedAssessmentCount), 0)
        due_cnt = max(int(s.dueSubmissionCount), 0)
        late_cnt = max(int(s.lateSubmissionCount), 0)
        missing_cnt = max(expected_cnt - due_cnt, 0) if expected_cnt >= due_cnt else np.nan
        sub_rate = (due_cnt / expected_cnt) if expected_cnt > 0 else np.nan
        late_rate = (late_cnt / due_cnt) if due_cnt > 0 else np.nan

        row = {
            "gender": map_gender(s.gender),
            "region": s.region or "Missing",
            "highest_education": s.highestEducation if s.highestEducation is not None else np.nan,
            "imd_band": s.imdBand if s.imdBand is not None else np.nan,
            "age_band": s.ageBand if s.ageBand is not None else 0,
            "num_of_prev_attempts": s.numOfPrevAttempts,
            "studied_credits": s.studiedCredits if s.studiedCredits is not None else np.nan,
            "disability": s.disability or "N",
            "date_registration": s.dateRegistration if s.dateRegistration is not None else np.nan,
            "missing_registration_date": 1 if s.dateRegistration is None else 0,
            "week_1_clicks": scaled_weeks[0],
            "week_2_clicks": scaled_weeks[1],
            "week_3_clicks": scaled_weeks[2],
            "week_4_clicks": scaled_weeks[3],
            "week_5_clicks": scaled_weeks[4],
            "week_6_clicks": scaled_weeks[5],
            "week_7_clicks": scaled_weeks[6],
            "week_8_clicks": scaled_weeks[7],
            "week_9_clicks": scaled_weeks[8],
            "week_10_clicks": scaled_weeks[9],
            "week_11_clicks": scaled_weeks[10],
            "week_12_clicks": scaled_weeks[11],
            "total_clicks": total_clicks,
            "active_weeks": active_weeks,
            "avg_clicks_active_week": avg_clicks_active,
            "expected_assessment_count": expected_cnt,
            "due_submission_count": due_cnt,
            "late_submission_count": late_cnt,
            "avg_days_late": s.avgDaysLate if s.avgDaysLate is not None else np.nan,
            "weighted_average_score": s.weightedAverageScore if s.weightedAverageScore is not None else np.nan,
            "missing_submission_count": missing_cnt,
            "submission_rate": sub_rate,
            "late_submission_rate": late_rate,
        }
        rows.append(row)

    df = pd.DataFrame(rows)[EXACT_33_FEATURES]
    for col in ["gender", "region", "disability"]:
        df[col] = df[col].astype("string").str.strip().fillna("Missing").astype("category")
    return df


def explain_risk(s: StudentInput, prob: float) -> list[str]:
    reasons = []
    if s.weightedAverageScore is not None and s.weightedAverageScore < 50:
        reasons.append(f"Điểm TB thấp ({s.weightedAverageScore / 10:.1f}/10)")
    if s.expectedAssessmentCount > 0 and (s.dueSubmissionCount / s.expectedAssessmentCount) < 0.7:
        reasons.append(f"Thiếu bài kiểm tra ({s.dueSubmissionCount}/{s.expectedAssessmentCount})")
    active = sum(1 for w in s.weeklyClicks[:12] if w and w > 0)
    if active <= 5:
        reasons.append(f"Ít tương tác học tập ({active}/12 tuần)")
    if not reasons and prob >= OPTIMAL_THRESHOLD:
        reasons.append("Suy giảm tương tác ở các tuần gần đây")
    return reasons


@app.get("/health")
def health_check():
    return {"status": "ok", "threshold": OPTIMAL_THRESHOLD}


@app.post("/predict")
def predict_students(req: PredictBatchRequest):
    if not req.students:
        return {"threshold": OPTIMAL_THRESHOLD, "predictions": []}

    try:
        X = build_feature_dataframe(req.students)
        probs = model.predict_proba(X)[:, 1]
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Lỗi dự đoán mô hình: {exc}")

    predictions = []
    for student, prob in zip(req.students, probs):
        p = float(prob)
        if p >= 0.65:
            risk_level = "HIGH"
        elif p >= OPTIMAL_THRESHOLD:
            risk_level = "MEDIUM"
        else:
            risk_level = "LOW"

        predictions.append({
            "studentId": student.studentId,
            "failProbability": round(p * 100, 1),
            "isAtRisk": p >= OPTIMAL_THRESHOLD,
            "riskLevel": risk_level,
            "reasons": explain_risk(student, p)
        })

    return {
        "threshold": round(OPTIMAL_THRESHOLD * 100, 1),
        "predictions": predictions
    }