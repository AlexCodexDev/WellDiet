const UNKNOWN = "UNKNOWN";

const toText = (value) => String(value ?? "").trim();
const normalize = (value) => toText(value).toLowerCase();

const NUMERIC_TYPES = new Set([
    "number", "numeric", "integer", "int", "decimal", "float", "double"
]);

const isNumericType = (type) => NUMERIC_TYPES.has(normalize(type));

const parseBoolean = (value) => {
    const normalized = normalize(value);
    if (["1", "true", "yes", "ya"].includes(normalized)) return true;
    if (["0", "false", "no", "tidak"].includes(normalized)) return false;
    return null;
}

const combineStatuses = (statuses, operator) => {
    if (statuses.length === 0) return false;

    if (operator === "OR") {
        if (statuses.includes(true)) return true;
        if (statuses.includes(UNKNOWN)) return UNKNOWN;
        return false;
    }

    if (statuses.includes(false)) return false;
    if (statuses.includes(UNKNOWN)) return UNKNOWN;
    return true;
}

const compareCondition = (actualValue, condition) => {
    const operator = toText(condition.operator);
    const expectedValue = condition.expectedValue;
    const dataType = normalize(condition.dataType || "text");

    if (isNumericType(dataType)) {
        const actual = Number(actualValue);
        const expected = Number(expectedValue);
        if (!Number.isFinite(actual) || !Number.isFinite(expected)) return false;

        switch (operator) {
            case "=": return actual === expected;
            case "!=": return actual !== expected;
            case ">": return actual > expected;
            case "<": return actual < expected;
            case ">=": return actual >= expected;
            case "<=": return actual <= expected;
            default: return false;
        }
    }

    if (dataType === "boolean") {
        const actual = parseBoolean(actualValue);
        const expected = parseBoolean(expectedValue);
        if (actual === null || expected === null) return false;
        if (operator === "=") return actual === expected;
        if (operator === "!=") return actual !== expected;
        return false;
    }

    const actual = normalize(actualValue);
    const expected = normalize(expectedValue);
    if (operator === "=") return actual === expected;
    if (operator === "!=") return actual !== expected;
    return false;
}

const makeQuestion = (condition) => ({
    factDefinitionId: Number(condition.factDefinitionId),
    factCode: condition.factCode,
    factName: condition.factName,
    questionText: condition.questionText,
    dataType: condition.dataType || "text",
    unit: condition.unit || null,
    inputOptions: Array.isArray(condition.inputOptions)
        ? condition.inputOptions
        : null
});

const evaluateCondition = (condition, facts) => {
    const factCode = toText(condition.factCode).toUpperCase();
    const operator = toText(condition.operator);
    const dataType = normalize(condition.dataType || "text");
    const expectedValue = condition.expectedValue;

    if (expectedValue === null || expectedValue === undefined || toText(expectedValue) === "") {
        return {
            status: UNKNOWN,
            configurationError: `Expected value untuk Fact ${factCode} belum diisi.`
        };
    }

    if (!["=", "!=", ">", "<", ">=", "<="] .includes(operator)) {
        return {
            status: UNKNOWN,
            configurationError: `Operator untuk Fact ${factCode} tidak valid.`
        };
    }

    if ([">", "<", ">=", "<="] .includes(operator) && !isNumericType(dataType)) {
        return {
            status: UNKNOWN,
            configurationError: `Operator ${operator} hanya boleh digunakan pada Fact numerik (${factCode}).`
        };
    }

    if (dataType === "boolean" && !["=", "!="].includes(operator)) {
        return {
            status: UNKNOWN,
            configurationError: `Fact boolean ${factCode} hanya mendukung operator = dan !=.`
        };
    }

    if (isNumericType(dataType) && !Number.isFinite(Number(expectedValue))) {
        return {
            status: UNKNOWN,
            configurationError: `Expected value untuk Fact numerik ${factCode} harus berupa angka.`
        };
    }

    if (dataType === "boolean" && parseBoolean(expectedValue) === null) {
        return {
            status: UNKNOWN,
            configurationError: `Expected value untuk Fact boolean ${factCode} harus true/false atau yes/no.`
        };
    }

    if (dataType === "select" && (!Array.isArray(condition.inputOptions) || condition.inputOptions.length === 0)) {
        return {
            status: UNKNOWN,
            configurationError: `Fact select ${factCode} belum memiliki input_options.`
        };
    }

    if (
        dataType === "select" &&
        !condition.inputOptions.some((option) => normalize(option) === normalize(expectedValue))
    ) {
        return {
            status: UNKNOWN,
            configurationError: `Expected value untuk Fact select ${factCode} tidak ada di input_options.`
        };
    }

    if (!facts.has(factCode)) {
        if (!toText(condition.questionText)) {
            return {
                status: UNKNOWN,
                configurationError: `Fact ${factCode} belum memiliki question_text.`
            };
        }

        return {
            status: UNKNOWN,
            missingFact: makeQuestion(condition)
        };
    }

    return {
        status: compareCondition(facts.get(factCode), condition),
        actualValue: facts.get(factCode)
    };
}

const evaluateConditionGroup = (group, facts) => {
    const conditions = [...(group.conditions ?? [])].sort(
        (a, b) => Number(a.sortOrder) - Number(b.sortOrder)
    );

    if (conditions.length === 0) {
        return {
            status: UNKNOWN,
            missingFacts: [],
            configurationError: `Condition Group ${group.sortOrder} tidak memiliki condition.`
        };
    }

    const conditionResults = conditions.map((condition) => ({
        condition,
        result: evaluateCondition(condition, facts)
    }));

    const operator = group.conditionOperator === "OR" ? "OR" : "AND";
    const status = combineStatuses(
        conditionResults.map((item) => item.result.status),
        operator
    );

    const relevantUnknowns = status === UNKNOWN
        ? conditionResults.filter((item) => item.result.status === UNKNOWN)
        : [];

    const configurationError = relevantUnknowns
        .map((item) => item.result.configurationError)
        .find(Boolean) ?? null;

    const missingFacts = relevantUnknowns
        .map((item) => item.result.missingFact)
        .filter(Boolean);

    return {
        status,
        missingFacts,
        configurationError,
        conditionResults
    };
}

export const evaluateRule = (rule, groups, facts) => {
    const orderedGroups = [...(groups ?? [])].sort(
        (a, b) => Number(a.sortOrder) - Number(b.sortOrder)
    );

    if (orderedGroups.length === 0) {
        return {
            status: UNKNOWN,
            missingFacts: [],
            configurationError: `Rule ${rule.code} belum memiliki condition group.`
        };
    }

    const groupResults = orderedGroups.map((group) => ({
        group,
        result: evaluateConditionGroup(group, facts)
    }));

    const operator = rule.groupOperator === "AND" ? "AND" : "OR";
    const status = combineStatuses(
        groupResults.map((item) => item.result.status),
        operator
    );

    const relevantUnknowns = status === UNKNOWN
        ? groupResults.filter((item) => item.result.status === UNKNOWN)
        : [];

    const configurationError = relevantUnknowns
        .map((item) => item.result.configurationError)
        .find(Boolean) ?? null;

    const missingFacts = relevantUnknowns.flatMap(
        (item) => item.result.missingFacts ?? []
    );

    return {
        status,
        missingFacts,
        configurationError,
        groupResults,
        explanation: status === true
            ? `Rule ${rule.code} terpenuhi.`
            : status === false
                ? `Rule ${rule.code} tidak terpenuhi.`
                : `Rule ${rule.code} masih membutuhkan jawaban Fact.`
    };
}

const evaluateGoal = (goal, rules, groupsByRule, facts) => {
    const goalRules = [...rules]
        .filter((rule) => Number(rule.goalId) === Number(goal.id))
        .sort((a, b) => Number(b.priority) - Number(a.priority) || Number(a.id) - Number(b.id));

    if (goalRules.length === 0) {
        return {
            goal,
            status: "inconclusive",
            matchedRule: null,
            ruleEvaluations: [],
            pendingRules: [],
            explanation: `Goal ${goal.name} belum memiliki Rule aktif.`
        };
    }

    const ruleEvaluations = goalRules.map((rule) => {
        const evaluation = evaluateRule(
            rule,
            groupsByRule.get(Number(rule.id)) ?? [],
            facts
        );

        return {
            rule,
            ...evaluation
        };
    });

    // Rules di dalam satu Goal adalah alternatif pembuktian (OR antar-Rule).
    // Rule prioritas tertinggi yang TRUE menjadi Rule hasil Goal tersebut.
    const matched = ruleEvaluations.find((item) => item.status === true);
    if (matched) {
        return {
            goal,
            status: "confirmed",
            matchedRule: matched.rule,
            ruleEvaluations,
            pendingRules: [],
            explanation: matched.rule.description ||
                `Goal ${goal.name} dibuktikan oleh Rule ${matched.rule.code}.`
        };
    }

    const pendingRules = ruleEvaluations.filter((item) => item.status === UNKNOWN);
    const configurationError = pendingRules
        .map((item) => item.configurationError)
        .find(Boolean) ?? null;

    if (configurationError) {
        return {
            goal,
            status: "configuration_error",
            matchedRule: null,
            ruleEvaluations,
            pendingRules,
            configurationError,
            explanation: configurationError
        };
    }

    if (pendingRules.length > 0) {
        return {
            goal,
            status: "pending",
            matchedRule: null,
            ruleEvaluations,
            pendingRules,
            explanation: `Goal ${goal.name} masih membutuhkan jawaban tambahan.`
        };
    }

    return {
        goal,
        status: "not_confirmed",
        matchedRule: null,
        ruleEvaluations,
        pendingRules: [],
        explanation: `Tidak ada Rule untuk Goal ${goal.name} yang terpenuhi.`
    };
}

const chooseNextQuestion = (pendingGoals) => {
    const candidates = new Map();

    for (const goalEvaluation of pendingGoals) {
        for (const pendingRule of goalEvaluation.pendingRules) {
            for (const question of pendingRule.missingFacts ?? []) {
                const code = toText(question.factCode).toUpperCase();
                if (!code) continue;

                if (!candidates.has(code)) {
                    candidates.set(code, {
                        question,
                        frequency: 0,
                        highestRulePriority: Number(pendingRule.rule.priority) || 0,
                        affectedGoals: new Map(),
                        affectedRules: new Set()
                    });
                }

                const candidate = candidates.get(code);
                candidate.frequency += 1;
                candidate.highestRulePriority = Math.max(
                    candidate.highestRulePriority,
                    Number(pendingRule.rule.priority) || 0
                );
                candidate.affectedGoals.set(
                    Number(goalEvaluation.goal.id),
                    {
                        code: goalEvaluation.goal.code,
                        name: goalEvaluation.goal.name
                    }
                );
                candidate.affectedRules.add(pendingRule.rule.code);
            }
        }
    }

    const sorted = [...candidates.values()].sort(
        (a, b) => b.frequency - a.frequency ||
            b.highestRulePriority - a.highestRulePriority ||
            a.question.factCode.localeCompare(b.question.factCode)
    );

    if (sorted.length === 0) return null;

    const selected = sorted[0];
    return {
        ...selected.question,
        affectedGoals: [...selected.affectedGoals.values()],
        affectedRules: [...selected.affectedRules]
    };
}

export const runBackwardChaining = (goals, rules, groupsByRule, facts) => {
    const goalEvaluations = goals.map((goal) =>
        evaluateGoal(goal, rules, groupsByRule, facts)
    );

    const configurationError = goalEvaluations.find(
        (item) => item.status === "configuration_error"
    );

    if (configurationError) {
        return {
            status: "configuration_error",
            message: `${configurationError.goal.code}: ${configurationError.configurationError}`,
            goalEvaluations,
            ruleEvaluations: goalEvaluations.flatMap((item) => item.ruleEvaluations)
        };
    }

    const pendingGoals = goalEvaluations.filter((item) => item.status === "pending");
    if (pendingGoals.length > 0) {
        const question = chooseNextQuestion(pendingGoals);

        if (!question) {
            return {
                status: "configuration_error",
                message: "Ada Rule yang pending, tetapi Fact yang perlu ditanyakan tidak ditemukan.",
                goalEvaluations,
                ruleEvaluations: goalEvaluations.flatMap((item) => item.ruleEvaluations)
            };
        }

        return {
            status: "needs_input",
            question,
            goalEvaluations,
            ruleEvaluations: goalEvaluations.flatMap((item) => item.ruleEvaluations)
        };
    }

    const hasConfirmedGoal = goalEvaluations.some(
        (item) => item.status === "confirmed"
    );

    return {
        status: hasConfirmedGoal ? "completed" : "no_match",
        goalEvaluations,
        ruleEvaluations: goalEvaluations.flatMap((item) => item.ruleEvaluations)
    };
}

export { UNKNOWN };