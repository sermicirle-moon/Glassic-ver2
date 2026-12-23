import json
import re
import traceback
from pathlib import Path
from typing import Any, Optional

import numpy as np
import pandas as pd
import xgboost as xgb
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, ValidationError

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "xgboost_week12_33feat.json"
META_PATH = BASE_DIR / "models" / "xgboost_week12_33feat_metadata.json"

app = FastAPI(title="Glassic Student Risk Prediction API")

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
    "missing_submission_count", "submission_rate", "late_submission_rate",
]

CATEGORICAL_COLS = ["gender", "region", "disability"]

# Các cột bắt buộc giữ trong ma trận 33 chiều để khớp file JSON đã train,
# nhưng hệ thống Glassic không thu thập nộp muộn nên luôn gán NaN & ẩn khỏi giải thích
DISABLED_EXPLAIN_FEATURES = {
    "late_submission_count",
    "avg_days_late",
    "late_submission_rate",
}

OULAD_TRAINING_CATEGORIES = {
    "gender": ["F", "M"],
    "disability": ["N", "Y"],
    "region": [
        "East Anglian Region",
        "East Midlands Region",
        "Ireland",
        "London Region",
        "North Region",
        "North Western Region",
        "Scotland",
        "South East Region",
        "South Region",
        "South West Region",
        "Wales",
        "West Midlands Region",
        "Yorkshire Region",
    ],
}

# Các đặc trưng hành vi từ model mà học sinh có thể tự cải thiện (đã bỏ nộp muộn)
ACTIONABLE_FEATURES = {
    "weighted_average_score",
    "submission_rate",
    "missing_submission_count",
    "active_weeks",
    "total_clicks",
    "avg_clicks_active_week",
    *(f"week_{w}_clicks" for w in range(1, 13)),
}

SCALED_CLICK_FEATURES = {
    "total_clicks",
    "avg_clicks_active_week",
    *(f"week_{w}_clicks" for w in range(1, 13)),
}

TEACHER_LABELS = {
    "gender": "Giới tính (bối cảnh)",
    "region": "Khu vực địa lý (bối cảnh - lưu ý dấu hiệu overfit)",
    "highest_education": "Trình độ học vấn đầu vào (bối cảnh)",
    "imd_band": "Chỉ số kinh tế - xã hội vùng (bối cảnh)",
    "age_band": "Nhóm tuổi (bối cảnh)",
    "num_of_prev_attempts": "Số lần học lại trước đó (bối cảnh)",
    "studied_credits": "Số tín chỉ đang theo học (bối cảnh)",
    "disability": "Tình trạng khuyết tật (bối cảnh)",
    "date_registration": "Thời điểm đăng ký môn (bối cảnh)",
    "missing_registration_date": "Thiếu ngày đăng ký môn (bối cảnh)",
    "total_clicks": "Tổng lượt tương tác học tập",
    "active_weeks": "Số tuần có tương tác học tập",
    "avg_clicks_active_week": "Tương tác TB mỗi tuần hoạt động",
    "expected_assessment_count": "Tổng số bài đánh giá dự kiến",
    "due_submission_count": "Số bài tập đến hạn/đã ghi nhận",
    "weighted_average_score": "Điểm TB có trọng số",
    "missing_submission_count": "Số bài chưa nộp",
    "submission_rate": "Tỷ lệ hoàn thành bài nộp",
    "attendance_rate": "Tỷ lệ chuyên cần (quy tắc điểm danh)",
}

DEFAULT_SCALE_FACTOR = 15.0
HIDDEN_RISK_SCORE_THRESHOLD = 60.0  # Thang 0 - 100 (tương đương >= 6.0/10)

# --- Ngưỡng quy tắc điểm danh (if-else, tách biệt khỏi mô hình XGBoost) ---
MIN_ATTENDANCE_SESSIONS = 1       # Số buổi đã điểm danh tối thiểu để áp dụng rule
ATTENDANCE_HIGH_RATE = 70.0       # < 70% hoặc vắng >= 3 buổi -> cảnh báo cao (+25%)
ATTENDANCE_MEDIUM_RATE = 85.0     # < 85% hoặc vắng >= 2 buổi -> cảnh báo TB (+12%)
ATTENDANCE_GOOD_RATE = 90.0       # >= 90% (từ 2 buổi trở lên) -> yếu tố bảo vệ
ATTENDANCE_HIGH_ABSENT = 3
ATTENDANCE_MEDIUM_ABSENT = 2
ATTENDANCE_HIGH_BONUS_PCT = 25.0
ATTENDANCE_MEDIUM_BONUS_PCT = 12.0

# --- Load model & metadata khi khởi động ---
model = xgb.XGBClassifier(enable_categorical=True)
if not MODEL_PATH.exists():
    raise RuntimeError(
        f"Không tìm thấy file model tại {MODEL_PATH}. Hãy chạy 03_train_xgboost_week12.py trước."
    )
model.load_model(str(MODEL_PATH))

OPTIMAL_THRESHOLD = 0.440
meta: dict[str, Any] = {}
if META_PATH.exists():
    with open(META_PATH, "r", encoding="utf-8") as f:
        meta = json.load(f)
        OPTIMAL_THRESHOLD = float(meta.get("optimal_threshold_oof_train", 0.440))

_booster = model.get_booster()
_feature_names = _booster.feature_names or []
_feature_types = _booster.feature_types or []
_type_map = (
    dict(zip(_feature_names, _feature_types))
    if len(_feature_names) == len(_feature_types)
    else {}
)

if _feature_names and _feature_names != EXACT_33_FEATURES:
    print("[ML Startup WARNING] Thứ tự/tên đặc trưng trong model JSON khác EXACT_33_FEATURES!")

print(
    f"[ML Startup] xgboost={xgb.__version__} | pandas={pd.__version__} | "
    f"threshold={OPTIMAL_THRESHOLD} | n_features={len(_feature_names)} | "
    f"disabled_explain={sorted(DISABLED_EXPLAIN_FEATURES)} | attendance_rule=ON"
)


# --- Pydantic schemas ---
class StudentInput(BaseModel):
    studentId: str
    gender: Optional[str] = None
    ageBand: Optional[int] = 0
    dateRegistration: Optional[float] = 0.0
    weeklyClicks: list[Optional[float]] = Field(default_factory=list)
    clickScaleFactor: Optional[float] = DEFAULT_SCALE_FACTOR
    weightedAverageScore: Optional[float] = None  # Thang 0 - 100
    expectedAssessmentCount: int = 0
    dueSubmissionCount: int = 0
    # Trường điểm danh (áp dụng bằng quy tắc if-else riêng, không đưa vào XGBoost)
    attendanceRate: Optional[float] = None        # Thang 0 - 100 (%)
    presentCount: Optional[int] = None
    excusedCount: Optional[int] = None
    absentCount: Optional[int] = None
    totalSchedules: Optional[int] = None
    # Các trường bối cảnh OULAD (tùy chọn)
    region: Optional[str] = None
    highestEducation: Optional[float] = None
    imdBand: Optional[float] = None
    studiedCredits: Optional[float] = None
    numOfPrevAttempts: int = 0
    disability: Optional[str] = "N"


class PredictBatchRequest(BaseModel):
    students: list[StudentInput]


class WhatIfRequest(BaseModel):
    student: StudentInput
    changes: dict[str, Any] = Field(
        default_factory=dict,
        description="Các trường của StudentInput muốn thay đổi để mô phỏng lại rủi ro",
    )


# --- Helper functions ---
def sigmoid(x: np.ndarray | float) -> np.ndarray | float:
    return 1.0 / (1.0 + np.exp(-np.clip(x, -50.0, 50.0)))


def is_missing(val: Any) -> bool:
    if val is None:
        return True
    try:
        return bool(pd.isna(val))
    except (TypeError, ValueError):
        return False


def to_json_safe(val: Any, ndigits: Optional[int] = None) -> Any:
    if is_missing(val):
        return None
    if isinstance(val, (np.bool_, bool)):
        return bool(val)
    if isinstance(val, (np.integer, int)):
        return int(val)
    if isinstance(val, (np.floating, float)):
        fval = float(val)
        if not np.isfinite(fval):
            return None
        return round(fval, ndigits) if ndigits is not None else fval
    return val


def resolve_scale_factor(raw_factor: Optional[float]) -> float:
    if is_missing(raw_factor):
        return DEFAULT_SCALE_FACTOR
    val = float(raw_factor)
    if not np.isfinite(val) or val <= 0:
        raise ValueError("clickScaleFactor phải là số dương.")
    return val


def clean_category(raw: Any) -> Optional[str]:
    if is_missing(raw):
        return None
    val = str(raw).strip()
    if val == "" or val.lower() == "missing":
        return None
    return val


def map_gender(raw: Optional[str]) -> Optional[str]:
    val = clean_category(raw)
    if val is None:
        return None
    low = val.lower()
    if low in ("nam", "m", "male"):
        return "M"
    if low in ("nữ", "nu", "f", "female"):
        return "F"
    return None


def map_disability(raw: Optional[str]) -> Optional[str]:
    val = clean_category(raw)
    if val is None:
        return None
    low = val.lower()
    if low in ("y", "yes", "có", "co", "1", "true"):
        return "Y"
    if low in ("n", "no", "không", "khong", "0", "false"):
        return "N"
    return None


def get_feature_label(feature: str) -> str:
    week_m = re.fullmatch(r"week_(\d+)_clicks", feature)
    if week_m:
        return f"Tương tác tuần {week_m.group(1)}"
    return TEACHER_LABELS.get(feature, feature)


def get_display_value(feature: str, model_val: Any, scale_factor: float) -> Any:
    if is_missing(model_val):
        return None
    if feature in SCALED_CLICK_FEATURES:
        return round(float(model_val) / scale_factor, 1)
    return to_json_safe(model_val, ndigits=2)


def evaluate_attendance_rule(student: StudentInput, ignore_absent_override: bool = False) -> dict[str, Any]:
    """Đánh giá rủi ro chuyên cần bằng quy tắc if-else (tách biệt với XGBoost/TreeSHAP)."""
    present = int(student.presentCount) if not is_missing(student.presentCount) else None
    excused = int(student.excusedCount) if not is_missing(student.excusedCount) else None
    absent = (
        None
        if (ignore_absent_override or is_missing(student.absentCount))
        else int(student.absentCount)
    )

    total = int(student.totalSchedules) if not is_missing(student.totalSchedules) else None
    if total is None and present is not None and excused is not None and absent is not None:
        total = present + excused + absent

    rate: Optional[float] = None
    if not is_missing(student.attendanceRate):
        rate = float(np.clip(float(student.attendanceRate), 0.0, 100.0))
    elif total is not None and total > 0 and present is not None:
        exc_val = excused or 0
        rate = round(((present + exc_val * 0.5) / total) * 100.0, 1)

    # Chưa có dữ liệu điểm danh hoặc chưa đủ số buổi tối thiểu
    if rate is None or (total is not None and total < MIN_ATTENDANCE_SESSIONS):
        return {
            "hasData": False,
            "attendanceRate": None,
            "bonusPct": 0.0,
            "warningItem": None,
            "teacherReason": None,
            "protectiveFactor": None,
        }

    # Tạo mô tả chi tiết khớp dữ liệu thực tế có gửi lên
    parts = [f"{rate:.1f}%"]
    if absent is not None and total is not None and total > 0:
        detail = f"vắng không phép {absent}/{total} buổi"
        if excused is not None and excused > 0:
            detail += f", có phép {excused} buổi"
        parts.append(detail)
    elif absent is not None:
        parts.append(f"vắng không phép {absent} buổi")
    summary_text = " (".join(parts) + (")" if len(parts) > 1 else "")

    is_high = rate < ATTENDANCE_HIGH_RATE or (absent is not None and absent >= ATTENDANCE_HIGH_ABSENT)
    is_medium = not is_high and (
        rate < ATTENDANCE_MEDIUM_RATE or (absent is not None and absent >= ATTENDANCE_MEDIUM_ABSENT)
    )

    if is_high:
        bonus = ATTENDANCE_HIGH_BONUS_PCT
        warning_item = {
            "feature": "attendance_rate",
            "label": "Chuyên cần thấp",
            "impactPct": bonus,
            "source": "RULE_ATTENDANCE",
            "issue": f"Tỷ lệ chuyên cần đang ở mức báo động: {summary_text}.",
            "action": (
                "Sắp xếp đi học đầy đủ từ buổi tới, chủ động báo trước giảng viên khi có việc bận "
                "và chép/xem lại bài của các buổi đã vắng."
            ),
        }
        teacher_reason = {
            "feature": "attendance_rate",
            "label": "Chuyên cần thấp (quy tắc hệ thống)",
            "displayValue": round(rate, 1),
            "modelValue": None,
            "shapLogOdds": None,
            "estimatedImpactPct": bonus,
            "actionable": True,
            "source": "RULE_ATTENDANCE",
        }
        return {
            "hasData": True,
            "attendanceRate": round(rate, 1),
            "bonusPct": bonus,
            "warningItem": warning_item,
            "teacherReason": teacher_reason,
            "protectiveFactor": None,
        }

    if is_medium:
        bonus = ATTENDANCE_MEDIUM_BONUS_PCT
        warning_item = {
            "feature": "attendance_rate",
            "label": "Chuyên cần cần cải thiện",
            "impactPct": bonus,
            "source": "RULE_ATTENDANCE",
            "issue": f"Tỷ lệ chuyên cần đang có dấu hiệu giảm: {summary_text}.",
            "action": (
                "Duy trì đi học đều các buổi sắp tới để không tụt xuống ngưỡng cảnh báo "
                "và giữ trọn điểm chuyên cần."
            ),
        }
        teacher_reason = {
            "feature": "attendance_rate",
            "label": "Chuyên cần cần lưu ý (quy tắc hệ thống)",
            "displayValue": round(rate, 1),
            "modelValue": None,
            "shapLogOdds": None,
            "estimatedImpactPct": bonus,
            "actionable": True,
            "source": "RULE_ATTENDANCE",
        }
        return {
            "hasData": True,
            "attendanceRate": round(rate, 1),
            "bonusPct": bonus,
            "warningItem": warning_item,
            "teacherReason": teacher_reason,
            "protectiveFactor": None,
        }

    protective = None
    if rate >= ATTENDANCE_GOOD_RATE and (total is None or total >= 2):
        protective = {
            "feature": "attendance_rate",
            "label": "Chuyên cần tốt (quy tắc hệ thống)",
            "displayValue": round(rate, 1),
            "modelValue": None,
            "shapLogOdds": None,
            "estimatedImpactPct": 0.0,
            "actionable": True,
            "source": "RULE_ATTENDANCE",
        }

    return {
        "hasData": True,
        "attendanceRate": round(rate, 1),
        "bonusPct": 0.0,
        "warningItem": None,
        "teacherReason": None,
        "protectiveFactor": protective,
    }


def build_feature_dataframe(students: list[StudentInput]) -> pd.DataFrame:
    rows = []
    for s in students:
        scale_factor = resolve_scale_factor(s.clickScaleFactor)

        raw_weeks = list(s.weeklyClicks[:12])
        while len(raw_weeks) < 12:
            raw_weeks.append(np.nan)

        scaled_weeks = [
            (float(w) * scale_factor if not is_missing(w) else np.nan)
            for w in raw_weeks
        ]

        valid_weeks = [w for w in scaled_weeks if np.isfinite(w)]
        total_clicks = float(sum(valid_weeks)) if valid_weeks else 0.0
        active_weeks = int(sum(1 for w in valid_weeks if w > 0))
        avg_clicks_active = (total_clicks / active_weeks) if active_weeks > 0 else np.nan

        expected_cnt = max(int(s.expectedAssessmentCount), 0)
        due_cnt = max(int(s.dueSubmissionCount), 0)
        missing_cnt = max(expected_cnt - due_cnt, 0) if expected_cnt >= due_cnt else np.nan
        sub_rate = (due_cnt / expected_cnt) if expected_cnt > 0 else np.nan

        row = {
            "gender": map_gender(s.gender),
            "region": clean_category(s.region),
            "highest_education": float(s.highestEducation) if not is_missing(s.highestEducation) else np.nan,
            "imd_band": float(s.imdBand) if not is_missing(s.imdBand) else np.nan,
            "age_band": int(s.ageBand) if not is_missing(s.ageBand) else 0,
            "num_of_prev_attempts": max(int(s.numOfPrevAttempts), 0),
            "studied_credits": float(s.studiedCredits) if not is_missing(s.studiedCredits) else np.nan,
            "disability": map_disability(s.disability),
            "date_registration": float(s.dateRegistration) if not is_missing(s.dateRegistration) else np.nan,
            "missing_registration_date": 1 if is_missing(s.dateRegistration) else 0,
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
            # Glassic không có chức năng nộp muộn -> để NaN để XGBoost xử lý như dữ liệu thiếu
            "late_submission_count": np.nan,
            "avg_days_late": np.nan,
            "weighted_average_score": (
                float(s.weightedAverageScore) if not is_missing(s.weightedAverageScore) else np.nan
            ),
            "missing_submission_count": missing_cnt,
            "submission_rate": sub_rate,
            "late_submission_rate": np.nan,
        }
        rows.append(row)

    df = pd.DataFrame(rows)[EXACT_33_FEATURES]
    for col in CATEGORICAL_COLS:
        allowed_cats = OULAD_TRAINING_CATEGORIES[col]
        allowed_set = set(allowed_cats)
        cleaned_vals = []
        for v in df[col].tolist():
            c = clean_category(v)
            cleaned_vals.append(c if c in allowed_set else np.nan)
        df[col] = pd.Categorical(cleaned_vals, categories=allowed_cats)
    return df


def build_student_message(feature: str, display_value: Any) -> dict[str, str]:
    """Dịch đặc trưng do TreeSHAP chọn thành thông báo tiếng Việt dễ hiểu + hướng khắc phục."""
    missing = is_missing(display_value)

    if feature == "weighted_average_score":
        if missing:
            return {
                "issue": "Chưa có điểm bài đánh giá nào được ghi nhận.",
                "action": "Kiểm tra các bài tập/bài kiểm tra đang mở và hoàn thành sớm để có điểm tích lũy.",
            }
        score_100 = float(display_value)
        return {
            "issue": f"Điểm trung bình có trọng số hiện ở mức {score_100:.1f}/100 ({score_100 / 10:.1f}/10).",
            "action": "Ưu tiên ôn lại kiến thức các bài có trọng số cao và chủ động hỏi bài/đăng ký phụ đạo với giảng viên trong tuần này.",
        }

    if feature == "submission_rate":
        rate_txt = "thấp" if missing else f"{float(display_value) * 100:.0f}%"
        return {
            "issue": f"Tỷ lệ hoàn thành bài kiểm tra/bài đánh giá ({rate_txt}) còn thiếu so với tiến độ lớp.",
            "action": "Rà soát các đầu điểm còn trống và trao đổi với giảng viên về lịch làm bù/kiểm tra bổ sung.",
        }

    if feature == "missing_submission_count":
        cnt_txt = "nhiều" if missing else f"{int(round(float(display_value)))} bài"
        return {
            "issue": f"Bạn đang còn thiếu {cnt_txt} bài đánh giá so với tiến độ lớp.",
            "action": "Ưu tiên hoàn thành ngay các đầu điểm còn mở hoặc trao đổi với giảng viên về phương án kiểm tra bù.",
        }

    if feature == "active_weeks":
        wk_txt = "thấp" if missing else f"{int(round(float(display_value)))} tuần"
        return {
            "issue": f"Số tuần có tương tác học tập trên hệ thống còn ít ({wk_txt}).",
            "action": "Duy trì thói quen vào hệ thống học tối thiểu 2–3 buổi/tuần, kể cả những tuần không có bài kiểm tra.",
        }

    if feature in {"total_clicks", "avg_clicks_active_week"}:
        val_txt = "thấp" if missing else f"{float(display_value):g} lượt"
        prefix = "Tổng lượt" if feature == "total_clicks" else "Mức trung bình mỗi tuần"
        return {
            "issue": f"{prefix} tương tác với học liệu trên hệ thống đang ảnh hưởng không thuận lợi ({val_txt}).",
            "action": "Mở lại bài giảng, tài liệu và làm thêm bài luyện tập thay vì chỉ truy cập sát kỳ thi.",
        }

    week_match = re.fullmatch(r"week_(\d+)_clicks", feature)
    if week_match:
        wk = week_match.group(1)
        val_txt = "chưa có dữ liệu" if missing else f"{float(display_value):g} lượt"
        return {
            "issue": f"Mức tương tác học tập ở tuần {wk} ({val_txt}) đang kéo tăng rủi ro.",
            "action": f"Xem lại bài giảng và tài liệu trọng tâm của tuần {wk} để tránh hổng kiến thức nối sang các tuần sau.",
        }

    label = get_feature_label(feature)
    return {
        "issue": f"Chỉ số \"{label}\" đang ảnh hưởng không thuận lợi đến kết quả dự báo.",
        "action": "Trao đổi với giảng viên để rà soát lại tiến độ và kế hoạch học tập cá nhân.",
    }


def explain_single_row(
    student: StudentInput,
    row_values: pd.Series,
    contrib_row: np.ndarray,
    margin: float,
    top_k: int = 3,
    ignore_absent_override: bool = False,
) -> dict[str, Any]:
    """Kết hợp TreeSHAP (XGBoost) và quy tắc điểm danh (if-else) tách biệt rõ nguồn."""
    scale_factor = resolve_scale_factor(student.clickScaleFactor)
    ml_prob = float(sigmoid(margin))
    ml_prob_pct = round(ml_prob * 100.0, 1)
    shap_sum = float(np.sum(contrib_row))

    if not np.isclose(shap_sum, margin, atol=1e-3):
        print(
            f"[ML SHAP WARNING] studentId={student.studentId}: "
            f"sum(contribs)={shap_sum:.5f} != margin={margin:.5f}"
        )

    shap_values = contrib_row[:-1]
    base_log_odds = float(contrib_row[-1])

    risk_items = []
    protective_items = []

    for feat, phi_raw in zip(EXACT_33_FEATURES, shap_values):
        # Ẩn các cột nộp muộn khỏi toàn bộ giải thích & thông báo
        if feat in DISABLED_EXPLAIN_FEATURES:
            continue

        phi = float(phi_raw)
        if not np.isfinite(phi) or abs(phi) < 1e-6:
            continue

        impact_pp = (ml_prob - float(sigmoid(margin - phi))) * 100.0
        model_val = row_values[feat]
        display_val = get_display_value(feat, model_val, scale_factor)

        item = {
            "feature": feat,
            "label": get_feature_label(feat),
            "displayValue": display_val,
            "modelValue": to_json_safe(model_val, ndigits=2),
            "shapLogOdds": round(phi, 4),
            "estimatedImpactPct": round(impact_pp, 1),
            "actionable": feat in ACTIONABLE_FEATURES,
            "source": "TREESHAP",
        }
        if phi > 0:
            risk_items.append(item)
        else:
            protective_items.append(item)

    risk_items.sort(key=lambda x: x["shapLogOdds"], reverse=True)
    protective_items.sort(key=lambda x: x["shapLogOdds"])

    ml_teacher_reasons = risk_items[:top_k]
    actionable_ml_reasons = [x for x in risk_items if x["actionable"]][:top_k]
    protective_factors = protective_items[:2]

    # Tầng quy tắc điểm danh (if-else)
    att_rule = evaluate_attendance_rule(student, ignore_absent_override=ignore_absent_override)
    att_bonus_pct = float(att_rule["bonusPct"])

    final_prob_pct = round(min(99.0, ml_prob_pct + att_bonus_pct), 1)
    is_at_risk = (final_prob_pct / 100.0) >= OPTIMAL_THRESHOLD

    if final_prob_pct >= 65.0:
        risk_level = "HIGH"
    elif is_at_risk:
        risk_level = "MEDIUM"
    else:
        risk_level = "LOW"

    # Hợp nhất giải thích cho giáo viên (điểm danh gắn nhãn RULE_ATTENDANCE riêng)
    teacher_reasons = []
    if att_rule["teacherReason"]:
        teacher_reasons.append(att_rule["teacherReason"])
    teacher_reasons.extend(ml_teacher_reasons)

    if att_rule["protectiveFactor"]:
        protective_factors = [att_rule["protectiveFactor"], *protective_factors]

    hidden_risk_flag = bool(
        is_at_risk
        and not is_missing(student.weightedAverageScore)
        and float(student.weightedAverageScore) >= HIDDEN_RISK_SCORE_THRESHOLD
    )

    # Giữ tương thích ngược trường reasons: list[str]
    legacy_reasons = []
    if att_rule["warningItem"]:
        legacy_reasons.append(
            f"{att_rule['warningItem']['label']} (+{att_bonus_pct:.1f}% rủi ro)"
        )
    legacy_source = actionable_ml_reasons if actionable_ml_reasons else ml_teacher_reasons
    legacy_reasons.extend(
        f"{r['label']} (+{r['estimatedImpactPct']:.1f}% rủi ro)"
        for r in legacy_source
    )

    # Nội dung thông báo gửi học sinh (chỉ gồm hành vi tự cải thiện + quy tắc điểm danh)
    student_items = []
    if att_rule["warningItem"]:
        student_items.append(att_rule["warningItem"])

    if is_at_risk:
        for r in actionable_ml_reasons:
            msg = build_student_message(r["feature"], r["displayValue"])
            student_items.append({
                "feature": r["feature"],
                "label": r["label"],
                "impactPct": r["estimatedImpactPct"],
                "source": "TREESHAP",
                "issue": msg["issue"],
                "action": msg["action"],
            })

    if not is_at_risk and not att_rule["warningItem"]:
        notification = {
            "sendWarning": False,
            "title": "Tiến độ học tập đang ổn định",
            "message": (
                f"Nguy cơ gặp khó khăn cuối kỳ hiện ở mức thấp ({final_prob_pct:.1f}%). "
                "Hãy tiếp tục duy trì nhịp độ học tập và chuyên cần hiện tại."
            ),
            "items": [],
        }
    elif not is_at_risk and att_rule["warningItem"]:
        # ML báo an toàn nhưng điểm danh dưới ngưỡng -> vẫn nhắc nhở học sinh đi học đều
        notification = {
            "sendWarning": True,
            "title": f"Nhắc nhở chuyên cần ({att_rule['attendanceRate']:.1f}%)",
            "message": (
                "Kết quả học tập hiện chưa ở nhóm rủi ro cao, nhưng chuyên cần của bạn "
                "đang giảm xuống dưới ngưỡng an toàn. Hãy khắc phục sớm:"
            ),
            "items": student_items[:4],
        }
    elif student_items:
        notification = {
            "sendWarning": True,
            "title": f"Cảnh báo sớm: Nguy cơ không đạt môn hiện ở mức {final_prob_pct:.1f}%",
            "message": (
                "Nếu giữ nguyên nhịp độ học tập hiện tại, nguy cơ gặp khó khăn cuối kỳ đang cao. "
                "Dưới đây là các yếu tố hành vi ảnh hưởng mạnh nhất và cách khắc phục ngay:"
            ),
            "items": student_items[:4],
        }
    else:
        notification = {
            "sendWarning": True,
            "title": f"Cảnh báo sớm: Nên trao đổi với giảng viên ({final_prob_pct:.1f}%)",
            "message": (
                "Hệ thống ghi nhận bạn có thể cần thêm hỗ trợ để giữ vững tiến độ. "
                "Hãy chủ động hẹn trao đổi ngắn với giảng viên để được tư vấn lộ trình học phù hợp."
            ),
            "items": [],
        }

    return {
        "studentId": student.studentId,
        "failProbability": final_prob_pct,
        "mlFailProbability": ml_prob_pct,
        "attendanceRiskBonus": att_bonus_pct,
        "isAtRisk": is_at_risk,
        "riskLevel": risk_level,
        "hiddenRiskFlag": hidden_risk_flag,
        "baseLogOdds": round(base_log_odds, 4),
        "reasons": legacy_reasons,
        "teacherReasons": teacher_reasons,
        "protectiveFactors": protective_factors,
        "studentNotification": notification,
    }


def run_batch_inference(students: list[StudentInput]) -> tuple[pd.DataFrame, np.ndarray, np.ndarray]:
    X = build_feature_dataframe(students)
    dmat = xgb.DMatrix(X, enable_categorical=True)
    contribs = _booster.predict(dmat, pred_contribs=True)   # shape: (N, 34)
    margins = _booster.predict(dmat, output_margin=True)    # shape: (N,)
    return X, contribs, margins


# --- Endpoints ---
@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "xgboostVersion": xgb.__version__,
        "threshold": OPTIMAL_THRESHOLD,
        "explainMethod": "TreeSHAP (xgboost pred_contribs=True) + Attendance Rule (if-else)",
        "disabledExplainFeatures": sorted(DISABLED_EXPLAIN_FEATURES),
        "attendanceRuleEnabled": True,
    }


@app.post("/predict")
def predict_students(req: PredictBatchRequest):
    if not req.students:
        return {"threshold": round(OPTIMAL_THRESHOLD * 100.0, 1), "predictions": []}

    X = None
    try:
        X, contribs, margins = run_batch_inference(req.students)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        if X is not None:
            cat_debug = {col: list(X[col].cat.categories) for col in CATEGORICAL_COLS}
            print(f"[ML Predict Error] cat_categories={cat_debug}")
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Lỗi dự đoán mô hình: {exc}")

    predictions = [
        explain_single_row(student, X.iloc[i], contribs[i], float(margins[i]))
        for i, student in enumerate(req.students)
    ]

    return {
        "threshold": round(OPTIMAL_THRESHOLD * 100.0, 1),
        "predictions": predictions,
    }


@app.post("/what-if")
def simulate_what_if(req: WhatIfRequest):
    """Mô phỏng thay đổi hành vi (điểm, tương tác hoặc tỷ lệ chuyên cần)."""
    valid_fields = set(StudentInput.model_fields.keys())
    unknown_keys = sorted(set(req.changes.keys()) - valid_fields)
    if unknown_keys:
        raise HTTPException(
            status_code=400,
            detail=f"Trường không hợp lệ trong changes: {unknown_keys}",
        )

    try:
        base_data = req.student.model_dump()
        updated_student = StudentInput.model_validate({**base_data, **req.changes})
        ignore_absent_override = (
            "attendanceRate" in req.changes and "absentCount" not in req.changes
        )
        X, contribs, margins = run_batch_inference([req.student, updated_student])
    except ValidationError as exc:
        raise HTTPException(status_code=400, detail=f"Dữ liệu thay đổi không hợp lệ: {exc.errors()}")
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Lỗi mô phỏng What-If: {exc}")

    before = explain_single_row(req.student, X.iloc[0], contribs[0], float(margins[0]))
    after = explain_single_row(
        updated_student,
        X.iloc[1],
        contribs[1],
        float(margins[1]),
        ignore_absent_override=ignore_absent_override,
    )

    return {
        "studentId": req.student.studentId,
        "threshold": round(OPTIMAL_THRESHOLD * 100.0, 1),
        "beforeProbability": before["failProbability"],
        "afterProbability": after["failProbability"],
        "dropPoints": round(before["failProbability"] - after["failProbability"], 1),
        "beforeIsAtRisk": before["isAtRisk"],
        "afterIsAtRisk": after["isAtRisk"],
        "updatedNotification": after["studentNotification"],
    }