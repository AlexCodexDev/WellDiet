import { Router } from "express";
import * as Controller from "../domain/diagnosis/controller.js";
import { authenticate } from "../middleware/auth.js";

const diagnosisRouter = Router();

diagnosisRouter.use(authenticate);

diagnosisRouter.post("/start", Controller.StartDiagnosisController);
diagnosisRouter.post("/:assessmentId/answer", Controller.SubmitDiagnosisAnswerController);

export default diagnosisRouter;
