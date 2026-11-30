import * as Services from "./services.js";

const getUserId = (req) => {
    const userId = req.user?.id;
    if (!userId) {
        throw Object.assign(new Error("Unauthorized."), { statusCode: 401 });
    }
    return userId;
}

const handleError = (res, error, label) => {
    console.error(`${label}:`, error);
    const statusCode = error.statusCode || 500;

    return res.status(statusCode).json({
        success: false,
        message: statusCode >= 500
            ? "Terjadi kesalahan saat memproses diagnosis."
            : error.message
    });
}

export const StartDiagnosisController = async (req, res) => {   
    try {
        const userId = getUserId(req);
        const result = await Services.StartDiagnosisServices(userId, req.body);

        return res.status(201).json({
            success: true,
            message: "Diagnosis berhasil dimulai.",
            data: result
        });
    } catch (error) {
        return handleError(res, error, "START DIAGNOSIS CONTROLLER");
    }
}

export const SubmitDiagnosisAnswerController = async (req, res) => {
    try {
        const userId = getUserId(req);
        const result = await Services.SubmitDiagnosisAnswerServices(
            req.params.assessmentId,
            userId,
            req.body
        );

        return res.status(200).json({
            success: true,
            message: "Jawaban berhasil diproses.",
            data: result
        });
    } catch (error) {
        return handleError(res, error, "SUBMIT DIAGNOSIS ANSWER CONTROLLER");
    }
}