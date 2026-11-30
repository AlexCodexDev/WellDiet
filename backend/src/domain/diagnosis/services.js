import * as DAO from "./dao.js";

const createError = (message, statusCode = 400) =>
    Object.assign(new Error(message), { statusCode });

const parsePositiveNumber = (value, label) => {
    const number = Number(value);
    if (!Number.isFinite(number) || number <= 0) {
        throw createError(`${label} harus berupa angka lebih besar dari 0.`);
    }
    return number;
}

export const StartDiagnosisServices = async (userId, data = {}) => {
    const age = Number(data.age);
    if (!Number.isInteger(age) || age < 1 || age > 120) {
        throw createError("Age harus berupa bilangan bulat antara 1 sampai 120.");
    }

    const gender = String(data.gender ?? "").trim().toLowerCase();
    if (!["male", "female"].includes(gender)) {
        throw createError("Gender harus male atau female.");
    }

    const heightCm = parsePositiveNumber(data.heightCm, "Height");
    const currentWeightKg = parsePositiveNumber(
        data.currentWeightKg,
        "Current weight"
    );
    const targetWeightKg = parsePositiveNumber(
        data.targetWeightKg,
        "Target weight"
    );

    if (heightCm > 300) throw createError("Height tidak boleh lebih dari 300 cm.");
    if (currentWeightKg > 700) throw createError("Current weight tidak valid.");
    if (targetWeightKg > 700) throw createError("Target weight tidak valid.");

    return DAO.StartDiagnosisDAO(userId, {
        age,
        gender,
        heightCm,
        currentWeightKg,
        targetWeightKg
    });
}

export const SubmitDiagnosisAnswerServices = async (
    assessmentId,
    userId,
    data = {}
) => {
    const id = Number(assessmentId);
    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError("Assessment ID tidak valid.");
    }

    const factCode = String(data.factCode ?? "").trim();
    const answerValue = String(data.answerValue ?? "").trim();

    if (!factCode) throw createError("Fact code wajib dikirim.");
    if (!answerValue) throw createError("Jawaban tidak boleh kosong.");

    return DAO.SubmitDiagnosisAnswerDAO(id, userId, factCode, answerValue);
}