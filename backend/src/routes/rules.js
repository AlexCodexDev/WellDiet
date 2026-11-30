import { Router } from "express";
import * as Controller from "../domain/rules/controller.js";
import { rules } from "../db/schema.js";

const rulesRouter = Router();

rulesRouter.get("/fetch", Controller.FetchRulesController);

rulesRouter.post("/create", Controller.CreateRuleController);

rulesRouter.put("/update/:id", Controller.UpdateController);

rulesRouter.delete("/delete/:id", Controller.DeleteController);

export default rulesRouter;