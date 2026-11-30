import * as DAO from "./dao.js";

export const FetchServices = async () => {
    return await DAO.FetchDAO();
}

export const CreateServices = async (data) => {
  if (
    !data.code?.trim() ||
    !data.name?.trim() ||
    !data.goalCode?.trim() ||
    !data.description?.trim()
  ) {
    throw Object.assign(
      new Error("Rule information cannot be empty."),
      { statusCode: 400 }
    );
  }

  if (
    !Number.isInteger(Number(data.priority)) ||
    Number(data.priority) < 1
  ) {
    throw Object.assign(
      new Error("Priority must be at least 1."),
      { statusCode: 400 }
    );
  }

  const logicalOperators = ["AND", "OR"];

  if (!logicalOperators.includes(data.groupOperator)) {
    throw Object.assign(
      new Error("Invalid rule group operator."),
      { statusCode: 400 }
    );
  }

  if (
    !Array.isArray(data.conditionGroups) ||
    data.conditionGroups.length === 0
  ) {
    throw Object.assign(
      new Error("At least one condition group is required."),
      { statusCode: 400 }
    );
  }

  const comparisonOperators = [
    "=", "!=", ">", "<", ">=", "<="
  ];

  for (const group of data.conditionGroups) {
    if (!logicalOperators.includes(group.conditionOperator)) {
      throw Object.assign(
        new Error("Invalid condition group operator."),
        { statusCode: 400 }
      );
    }

    if (
      !Array.isArray(group.conditions) ||
      group.conditions.length === 0
    ) {
      throw Object.assign(
        new Error("Each condition group must contain a condition."),
        { statusCode: 400 }
      );
    }

    for (const condition of group.conditions) {
      if (!condition.factCode?.trim()) {
        throw Object.assign(
          new Error("Fact cannot be empty."),
          { statusCode: 400 }
        );
      }

      if (!comparisonOperators.includes(condition.operator)) {
        throw Object.assign(
          new Error("Invalid comparison operator."),
          { statusCode: 400 }
        );
      }

      if (
        condition.expectedValue === null ||
        condition.expectedValue === undefined ||
        String(condition.expectedValue).trim() === ""
      ) {
        throw Object.assign(
          new Error("Expected value cannot be empty."),
          { statusCode: 400 }
        );
      }
    }
  }

  if (
    !Array.isArray(data.actions) ||
    data.actions.length === 0
  ) {
    throw Object.assign(
      new Error("Please select at least one action."),
      { statusCode: 400 }
    );
  }

  const actionCodes = data.actions.map(
    (action) => action.actionCode
  );

  if (actionCodes.some((code) => !code?.trim())) {
    throw Object.assign(
      new Error("Invalid action code."),
      { statusCode: 400 }
    );
  }

  if (new Set(actionCodes).size !== actionCodes.length) {
    throw Object.assign(
      new Error("Duplicate actions are not allowed."),
      { statusCode: 400 }
    );
  }

  await DAO.CreateDAO(data);
  return "Rule successful created.";
}

const createError = (message, statusCode = 400) => {
    return Object.assign(new Error(message), { statusCode });
}

export const UpdateServices = async (ruleId, data) => {
    const id = Number(ruleId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw createError("Invalid rule ID.");
    }

    const code = String(data.code ?? data.ruleCode ?? "").trim();
    const name = String(data.name ?? data.ruleName ?? "").trim();
    const goalCode = String(data.goalCode ?? "").trim();

    const description =
        data.description == null || String(data.description).trim() === ""
            ? null
            : String(data.description).trim();

    const priority = Number(data.priority);
    const groupOperator = data.groupOperator;

    if (!code || !name || !goalCode) {
        throw createError("Rule code, name, and goal are required.");
    }

    if (!Number.isInteger(priority) || priority < 1) {
        throw createError("Priority must be a positive integer.");
    }

    if (!["AND", "OR"].includes(groupOperator)) {
        throw createError("Invalid rule group operator.");
    }

    if (
        !Array.isArray(data.conditionGroups) ||
        data.conditionGroups.length === 0
    ) {
        throw createError("At least one condition group is required.");
    }

    const validOperators = ["=", "!=", ">", "<", ">=", "<="];

    const conditionGroups = data.conditionGroups.map((group, groupIndex) => {
        const conditionOperator =
            group.conditionOperator ?? group.groupOperator;

        if (!["AND", "OR"].includes(conditionOperator)) {
            throw createError(
                `Invalid operator in condition group ${groupIndex + 1}.`
            );
        }

        if (
            !Array.isArray(group.conditions) ||
            group.conditions.length === 0
        ) {
            throw createError(
                `Condition group ${groupIndex + 1} must contain at least one condition.`
            );
        }

        const conditions = group.conditions.map((condition, conditionIndex) => {
            const factCode = String(
                condition.factCode ?? condition.factId ?? ""
            ).trim();

            const expectedValue = String(
                condition.expectedValue ?? ""
            ).trim();

            if (!factCode) {
                throw createError(
                    `Fact is required in group ${groupIndex + 1}.`
                );
            }

            if (!validOperators.includes(condition.operator)) {
                throw createError(
                    `Invalid comparison operator in group ${groupIndex + 1}.`
                );
            }

            // String "0" tetap dianggap nilai valid.
            if (expectedValue === "") {
                throw createError(
                    `Expected value is required in group ${groupIndex + 1}.`
                );
            }

            return {
                factCode,
                operator: condition.operator,
                expectedValue,
                sortOrder: condition.sortOrder ?? conditionIndex + 1
            };
        });

        return {
            conditionOperator,
            sortOrder: group.sortOrder ?? groupIndex + 1,
            conditions
        };
    });

    if (!Array.isArray(data.actions) || data.actions.length === 0) {
        throw createError("At least one action is required.");
    }

    const actions = data.actions.map((action, index) => ({
        actionCode: String(
            action.actionCode ?? action.code ?? ""
        ).trim(),
        sortOrder: action.sortOrder ?? index + 1
    }));

    if (actions.some(action => !action.actionCode)) {
        throw createError("Invalid action selected.");
    }

    const uniqueActionCodes = new Set(
        actions.map(action => action.actionCode)
    );

    if (uniqueActionCodes.size !== actions.length) {
        throw createError("Duplicate actions are not allowed.");
    }

    return await DAO.UpdateDAO(id, {
        code,
        name,
        goalCode,
        description,
        priority,
        groupOperator,
        conditionGroups,
        actions
    });
}

export const DeleteServices = async (ruleId) => {
    const id = Number(ruleId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw Object.assign(
            new Error("Invalid rule ID."),
            { statusCode: 400 }
        );
    }

    return await DAO.DeleteDAO(id);
};