import * as Services from "./services.js";

export const FetchRulesController = async (req, res) => {
    try {
        const result = await Services.FetchServices();

        return res.status(200).json(result);
    } catch (error) {
        console.error("FETCH RULES CONTROLLER:", error);
        return res.status(500).json(error.message);
    }
}

export const CreateRuleController = async (req, res) => {
    try {
      const result = await Services.CreateServices(req.body);
      return res.status(201).json(result);
    } catch (error) {
      const statusCode = error.statusCode || (
        error.code === "ER_DUP_ENTRY" ? 409 : 500
      );

      return res.status(statusCode).json({
        message: statusCode === 500
          ? "Internal server error."
          : error.message
      });
    }
}

export const UpdateController = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await Services.UpdateServices(id, req.body);

    return res.status(200).json({
        message: "Rule successful updated.",
        data: result
    });
  } catch (error) {
    console.error("UPDATE RULE CONTROLLER:", error);

    const statusCode = error.statusCode || (
        error.code === "ER_DUP_ENTRY" ? 409 : 500
    );

    return res.status(statusCode).json({
        success: false,
        message: statusCode === 500
            ? "Failed to update rule."
            : error.message
    });
  }
}

export const DeleteController = async (req, res) => {
  try {
      const { id } = req.params;

      const result = await Services.DeleteServices(id);

      return res.status(200).json({
          message: "Rule successful deleted.",
          data: result
      });
  } catch (error) {
      console.error("DELETE RULE CONTROLLER:", error);
      const statusCode = error.statusCode || 500;
      return res.status(statusCode).json({
          success: false,
          message: statusCode === 500
              ? "Failed to delete rule."
              : error.message
      });
  }
}