import db from "../../db/index.js";
import { runBackwardChaining } from "./engine.js";

const createError = (message, statusCode = 400) =>
    Object.assign(new Error(message), { statusCode });

const parseJson = (value, fallback = null) => {
    if (value == null) return fallback;
    if (Array.isArray(value) || typeof value === "object") return value;
    try {
        return JSON.parse(value);
    } catch {
        return fallback;
    }
}

const normalizeCode = (value) => String(value ?? "").trim().toUpperCase();

const DIRECT_FACTS = {
    AGE: (assessment) => assessment.age,
    GENDER: (assessment) => assessment.gender,
    HEIGHT: (assessment) => assessment.heightCm,
    HEIGHT_CM: (assessment) => assessment.heightCm,
    WEIGHT: (assessment) => assessment.currentWeightKg,
    CURRENT_WEIGHT: (assessment) => assessment.currentWeightKg,
    CURRENT_WEIGHT_KG: (assessment) => assessment.currentWeightKg,
    TARGET_WEIGHT: (assessment) => assessment.targetWeightKg,
    TARGET_WEIGHT_KG: (assessment) => assessment.targetWeightKg,
    BMI: (assessment) => assessment.bmi,
    BODY_MASS_INDEX: (assessment) => assessment.bmi
}

const logEvent = async (
    connection,
    userId,
    assessmentId,
    eventType,
    message,
    metadata = null
) => {
    await connection.execute(
        `INSERT INTO interface_logs
            (user_id, assessment_id, event_type, message, metadata)
         VALUES (?, ?, ?, ?, ?)`,
        [
            userId,
            assessmentId,
            eventType,
            message,
            metadata == null ? null : JSON.stringify(metadata)
        ]
    );
}

const getAssessment = async (connection, assessmentId, userId, lock = false) => {
    const [rows] = await connection.execute(
        `SELECT
            id,
            user_id AS userId,
            diet_category_id AS dietCategoryId,
            age,
            gender,
            height_cm AS heightCm,
            current_weight_kg AS currentWeightKg,
            target_weight_kg AS targetWeightKg,
            status
         FROM assessments
         WHERE id = ?
           AND user_id = ?
           AND deleted_at IS NULL
         LIMIT 1${lock ? " FOR UPDATE" : ""}`,
        [assessmentId, userId]
    );

    if (rows.length === 0) {
        throw createError("Assessment tidak ditemukan.", 404);
    }

    const assessment = rows[0];
    const heightInMeters = Number(assessment.heightCm) / 100;
    const weight = Number(assessment.currentWeightKg);
    assessment.bmi = heightInMeters > 0 && Number.isFinite(weight)
        ? Number((weight / (heightInMeters * heightInMeters)).toFixed(2))
        : null;

    return assessment;
}

const getFactValues = async (connection, assessment) => {
    const facts = new Map();

    // Profil awal sudah diketahui dari tabel assessments, sehingga tidak perlu
    // ditanyakan lagi meskipun Fact tersebut dipakai dalam rule_conditions.
    for (const [code, getter] of Object.entries(DIRECT_FACTS)) {
        const value = getter(assessment);
        if (value !== null && value !== undefined && String(value).trim() !== "") {
            facts.set(code, String(value));
        }
    }

    const [rows] = await connection.execute(
        `SELECT fd.code, af.value
         FROM assessments_facts af
         INNER JOIN fact_definitions fd
             ON fd.id = af.fact_definition_id
         WHERE af.assessment_id = ?
           AND af.deleted_at IS NULL
           AND fd.deleted_at IS NULL
           AND fd.is_active = 1`,
        [assessment.id]
    );

    for (const row of rows) {
        facts.set(normalizeCode(row.code), String(row.value));
    }

    return facts;
}

const getGoalsRulesAndGroups = async (connection) => {
    // Semua Goal aktif diambil. Diet Category tidak dipilih oleh user.
    const [goals] = await connection.execute(
        `SELECT
            g.id,
            g.code,
            g.name,
            g.diet_category_id AS dietCategoryId,
            dc.code AS dietCategoryCode,
            dc.name AS dietCategoryName
         FROM goals g
         INNER JOIN diet_categories dc
             ON dc.id = g.diet_category_id
         WHERE g.is_active = 1
           AND g.deleted_at IS NULL
           AND dc.is_active = 1
           AND dc.deleted_at IS NULL
         ORDER BY g.id ASC`
    );

    if (goals.length === 0) {
        return { goals: [], rules: [], groupsByRule: new Map() };
    }

    const goalIds = goals.map((goal) => goal.id);
    const goalPlaceholders = goalIds.map(() => "?").join(",");

    const [rules] = await connection.execute(
        `SELECT
            r.id,
            r.goal_id AS goalId,
            r.code,
            r.name,
            r.priority,
            COALESCE(r.group_operator, 'OR') AS groupOperator,
            r.description,
            g.code AS goalCode,
            g.name AS goalName,
            g.diet_category_id AS dietCategoryId,
            dc.code AS dietCategoryCode,
            dc.name AS dietCategoryName
         FROM rules r
         INNER JOIN goals g
             ON g.id = r.goal_id
         INNER JOIN diet_categories dc
             ON dc.id = g.diet_category_id
         WHERE r.goal_id IN (${goalPlaceholders})
           AND r.is_active = 1
           AND r.deleted_at IS NULL
         ORDER BY r.priority DESC, r.id ASC`,
        goalIds
    );

    if (rules.length === 0) {
        return { goals, rules: [], groupsByRule: new Map() };
    }

    const ruleIds = rules.map((rule) => rule.id);
    const rulePlaceholders = ruleIds.map(() => "?").join(",");

    const [groups] = await connection.execute(
        `SELECT
            id,
            rule_id AS ruleId,
            sort_order AS sortOrder,
            condition_operator AS conditionOperator
         FROM rule_condition_groups
         WHERE rule_id IN (${rulePlaceholders})
           AND deleted_at IS NULL
         ORDER BY rule_id, sort_order, id`,
        ruleIds
    );

    const groupsByRule = new Map();
    const groupMap = new Map();
    const groupIds = groups.map((group) => group.id);

    for (const row of groups) {
        const group = {
            id: Number(row.id),
            ruleId: Number(row.ruleId),
            sortOrder: Number(row.sortOrder),
            conditionOperator: row.conditionOperator === "OR" ? "OR" : "AND",
            conditions: []
        };

        groupMap.set(group.id, group);
        if (!groupsByRule.has(group.ruleId)) groupsByRule.set(group.ruleId, []);
        groupsByRule.get(group.ruleId).push(group);
    }

    if (groupIds.length === 0) {
        return { goals, rules, groupsByRule };
    }

    const groupPlaceholders = groupIds.map(() => "?").join(",");
    const [conditions] = await connection.execute(
        `SELECT
            rc.id,
            rc.rule_group_id AS ruleGroupId,
            rc.fact_definition_id AS factDefinitionId,
            rc.operator,
            rc.expected_value AS expectedValue,
            rc.sort_order AS sortOrder,
            fd.code AS factCode,
            fd.name AS factName,
            fd.question_text AS questionText,
            fd.data_type AS dataType,
            fd.unit,
            fd.input_options AS inputOptions
         FROM rule_conditions rc
         INNER JOIN fact_definitions fd
             ON fd.id = rc.fact_definition_id
         WHERE rc.rule_group_id IN (${groupPlaceholders})
           AND rc.deleted_at IS NULL
           AND fd.deleted_at IS NULL
           AND fd.is_active = 1
         ORDER BY rc.rule_group_id, rc.sort_order, rc.id`,
        groupIds
    );

    for (const row of conditions) {
        const group = groupMap.get(Number(row.ruleGroupId));
        if (!group) continue;

        group.conditions.push({
            id: Number(row.id),
            factDefinitionId: Number(row.factDefinitionId),
            operator: row.operator,
            expectedValue: row.expectedValue,
            sortOrder: Number(row.sortOrder),
            factCode: normalizeCode(row.factCode),
            factName: row.factName,
            questionText: row.questionText,
            dataType: row.dataType || "text",
            unit: row.unit,
            inputOptions: parseJson(row.inputOptions, null)
        });
    }

    return { goals, rules, groupsByRule };
}

const loadDiagnosisContext = async (connection, assessment) => {
    const facts = await getFactValues(connection, assessment);
    const { goals, rules, groupsByRule } = await getGoalsRulesAndGroups(connection);
    const outcome = runBackwardChaining(goals, rules, groupsByRule, facts);
    return { facts, goals, rules, groupsByRule, outcome };
}

const insertRuleEvaluationLogs = async (connection, assessment, outcome) => {
    for (const item of outcome.ruleEvaluations ?? []) {
        const status = item.status === true
            ? "matched"
            : item.status === false
                ? "not_matched"
                : "pending";

        await logEvent(
            connection,
            assessment.userId,
            assessment.id,
            "rule_evaluated",
            item.explanation || `Rule ${item.rule.code} dievaluasi.`,
            {
                ruleId: Number(item.rule.id),
                ruleCode: item.rule.code,
                ruleName: item.rule.name,
                goalId: Number(item.rule.goalId),
                goalCode: item.rule.goalCode,
                status,
                missingFactCodes: (item.missingFacts ?? []).map((fact) => fact.factCode)
            }
        );
    }
}

const getRuleActions = async (connection, ruleId) => {
    const [rows] = await connection.execute(
        `SELECT
            a.id AS actionId,
            a.code,
            a.name,
            a.description,
            ra.sort_order AS sortOrder
         FROM rule_actions ra
         INNER JOIN actions a
             ON a.id = ra.action_id
         WHERE ra.rule_id = ?
           AND ra.deleted_at IS NULL
           AND a.deleted_at IS NULL
           AND a.is_active = 1
         ORDER BY ra.sort_order, ra.id`,
        [ruleId]
    );

    return rows.map((row) => ({
        ...row,
        actionId: Number(row.actionId),
        sortOrder: Number(row.sortOrder)
    }));
}

const saveGoalResults = async (connection, assessment, goalEvaluations) => {
    const confirmedCategoryIds = new Set();

    for (const evaluation of goalEvaluations) {
        const goal = evaluation.goal;
        const matchedRule = evaluation.status === "confirmed"
            ? evaluation.matchedRule
            : null;

        const resultStatus = evaluation.status === "confirmed"
            ? "confirmed"
            : evaluation.status === "not_confirmed"
                ? "not_confirmed"
                : "inconclusive";

        const explanation = evaluation.explanation ||
            `Goal ${goal.name}: ${resultStatus}.`;

        const [insertResult] = await connection.execute(
            `INSERT INTO recommendation_results
                (assessment_id, goal_id, matched_rule_id, status, explanation)
             VALUES (?, ?, ?, ?, ?)`,
            [
                assessment.id,
                goal.id,
                matchedRule?.id ?? null,
                resultStatus,
                explanation
            ]
        );

        if (matchedRule) {
            confirmedCategoryIds.add(Number(goal.dietCategoryId));
            const actions = await getRuleActions(connection, matchedRule.id);

            for (let index = 0; index < actions.length; index++) {
                await connection.execute(
                    `INSERT INTO recommendation_result_actions
                        (result_id, action_id, sort_order)
                     VALUES (?, ?, ?)`,
                    [
                        insertResult.insertId,
                        actions[index].actionId,
                        actions[index].sortOrder ?? index + 1
                    ]
                );
            }
        }
    }

    const confirmedCount = goalEvaluations.filter(
        (item) => item.status === "confirmed"
    ).length;
    const assessmentStatus = confirmedCount > 0 ? "completed" : "inconclusive";
    const categoryId = confirmedCategoryIds.size === 1
        ? [...confirmedCategoryIds][0]
        : null;

    await connection.execute(
        `UPDATE assessments
         SET diet_category_id = ?,
             status = ?,
             completed_at = NOW(),
             updated_at = NOW()
         WHERE id = ?`,
        [categoryId, assessmentStatus, assessment.id]
    );

    await logEvent(
        connection,
        assessment.userId,
        assessment.id,
        confirmedCount > 0 ? "diagnosis_completed" : "diagnosis_inconclusive",
        confirmedCount > 0
            ? `${confirmedCount} Goal berhasil dibuktikan.`
            : "Tidak ada Goal yang berhasil dibuktikan berdasarkan jawaban user.",
        {
            confirmedCount,
            categoryId,
            goalResults: goalEvaluations.map((item) => ({
                goalId: Number(item.goal.id),
                goalCode: item.goal.code,
                status: item.status,
                matchedRuleCode: item.matchedRule?.code ?? null
            }))
        }
    );
}

const getSavedResults = async (connection, assessmentId) => {
    const [rows] = await connection.execute(
        `SELECT
            rr.id AS resultId,
            rr.status,
            rr.explanation,
            g.id AS goalId,
            g.code AS goalCode,
            g.name AS goalName,
            dc.id AS dietCategoryId,
            dc.code AS dietCategoryCode,
            dc.name AS dietCategoryName,
            r.id AS ruleId,
            r.code AS ruleCode,
            r.name AS ruleName
         FROM recommendation_results rr
         INNER JOIN goals g
             ON g.id = rr.goal_id
         INNER JOIN diet_categories dc
             ON dc.id = g.diet_category_id
         LEFT JOIN rules r
             ON r.id = rr.matched_rule_id
         WHERE rr.assessment_id = ?
           AND rr.deleted_at IS NULL
         ORDER BY rr.id ASC`,
        [assessmentId]
    );

    const results = [];
    for (const row of rows) {
        const [actions] = await connection.execute(
            `SELECT
                a.id AS actionId,
                a.code,
                a.name,
                a.description,
                rra.sort_order AS sortOrder
             FROM recommendation_result_actions rra
             INNER JOIN actions a
                 ON a.id = rra.action_id
             WHERE rra.result_id = ?
               AND rra.deleted_at IS NULL
             ORDER BY rra.sort_order, rra.id`,
            [row.resultId]
        );

        results.push({
            resultId: Number(row.resultId),
            status: row.status,
            explanation: row.explanation,
            goal: {
                id: Number(row.goalId),
                code: row.goalCode,
                name: row.goalName
            },
            dietCategory: {
                id: Number(row.dietCategoryId),
                code: row.dietCategoryCode,
                name: row.dietCategoryName
            },
            matchedRule: row.ruleId == null
                ? null
                : {
                    id: Number(row.ruleId),
                    code: row.ruleCode,
                    name: row.ruleName
                },
            actions: actions.map((action) => ({
                actionId: Number(action.actionId),
                code: action.code,
                name: action.name,
                description: action.description,
                sortOrder: Number(action.sortOrder)
            }))
        });
    }

    const hasConfirmed = results.some((item) => item.status === "confirmed");
    return {
        status: hasConfirmed ? "completed" : "no_match",
        assessmentId: Number(assessmentId),
        results,
        message: hasConfirmed
            ? "Diagnosis completed. Berikut Goal yang berhasil dibuktikan."
            : "Belum ada Goal yang dapat dibuktikan berdasarkan jawaban yang diberikan."
    };
};

const processAssessment = async (connection, assessmentId, userId) => {
    const assessment = await getAssessment(connection, assessmentId, userId, true);

    if (["completed", "inconclusive"].includes(assessment.status)) {
        return getSavedResults(connection, assessmentId);
    }

    if (assessment.status !== "in_progress") {
        throw createError("Assessment ini tidak lagi dalam status berjalan.", 409);
    }

    const { goals, outcome } = await loadDiagnosisContext(connection, assessment);

    if (goals.length === 0) {
        await connection.execute(
            `UPDATE assessments
             SET status = 'inconclusive', completed_at = NOW(), updated_at = NOW()
             WHERE id = ?`,
            [assessment.id]
        );
        await logEvent(
            connection,
            assessment.userId,
            assessment.id,
            "diagnosis_inconclusive",
            "Belum ada Goal aktif yang tersedia untuk proses diagnosis.",
            null
        );
        return {
            status: "no_match",
            assessmentId: Number(assessment.id),
            results: [],
            message: "Belum ada Goal aktif yang dapat dievaluasi."
        };
    }

    await insertRuleEvaluationLogs(connection, assessment, outcome);

    if (outcome.status === "configuration_error") {
        throw createError(outcome.message, 500);
    }

    if (outcome.status === "needs_input") {
        await logEvent(
            connection,
            assessment.userId,
            assessment.id,
            "question_requested",
            `Sistem meminta jawaban untuk Fact ${outcome.question.factCode}.`,
            {
                factDefinitionId: outcome.question.factDefinitionId,
                factCode: outcome.question.factCode,
                affectedGoals: outcome.question.affectedGoals,
                affectedRules: outcome.question.affectedRules
            }
        );

        return {
            status: "needs_input",
            assessmentId: Number(assessment.id),
            question: outcome.question
        };
    }

    await saveGoalResults(connection, assessment, outcome.goalEvaluations);
    return getSavedResults(connection, assessment.id);
};

const findFactDefinition = async (connection, factCode) => {
    const [rows] = await connection.execute(
        `SELECT
            id,
            code,
            name,
            question_text AS questionText,
            data_type AS dataType,
            unit,
            input_options AS inputOptions
         FROM fact_definitions
         WHERE code = ?
           AND is_active = 1
           AND deleted_at IS NULL
         LIMIT 1`,
        [factCode]
    );

    if (rows.length === 0) {
        throw createError(`Fact ${factCode} tidak ditemukan atau tidak aktif.`, 404);
    }

    return {
        ...rows[0],
        id: Number(rows[0].id),
        inputOptions: parseJson(rows[0].inputOptions, null)
    };
}

const canonicalizeAnswer = (definition, answerValue) => {
    const value = String(answerValue ?? "").trim();
    if (!value) throw createError("Jawaban tidak boleh kosong.");

    const type = String(definition.dataType || "text").toLowerCase();

    if (["number", "numeric", "integer", "int", "decimal", "float", "double"].includes(type)) {
        const numeric = Number(value);
        if (!Number.isFinite(numeric)) throw createError("Jawaban harus berupa angka.");
        if (["integer", "int"].includes(type) && !Number.isInteger(numeric)) {
            throw createError("Jawaban harus berupa bilangan bulat.");
        }
        return String(numeric);
    }

    if (type === "boolean") {
        const normalized = value.toLowerCase();
        if (["true", "1", "yes", "ya"].includes(normalized)) return "true";
        if (["false", "0", "no", "tidak"].includes(normalized)) return "false";
        throw createError("Jawaban boolean harus Yes atau No.");
    }

    const options = definition.inputOptions;
    if (Array.isArray(options) && options.length > 0) {
        const selected = options.find(
            (option) => String(option).toLowerCase() === value.toLowerCase()
        );
        if (selected === undefined) throw createError("Pilihan jawaban tidak valid.");
        return String(selected);
    }

    return value;
}

export const StartDiagnosisDAO = async (userId, data) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        // Tidak meminta diet_category_id karena Goal dan Category ditentukan
        // oleh hasil inferensi, bukan pilihan user.
        const [insert] = await connection.execute(
            `INSERT INTO assessments (
                user_id,
                diet_category_id,
                age,
                gender,
                height_cm,
                current_weight_kg,
                target_weight_kg,
                status
            ) VALUES (?, NULL, ?, ?, ?, ?, ?, 'in_progress')`,
            [
                userId,
                data.age,
                data.gender,
                data.heightCm,
                data.currentWeightKg,
                data.targetWeightKg
            ]
        );

        const assessmentId = Number(insert.insertId);

        await logEvent(
            connection,
            userId,
            assessmentId,
            "assessment_started",
            "User memulai diagnosis WellDiet tanpa memilih Goal atau Diet Category.",
            {
                profile: {
                    age: data.age,
                    gender: data.gender,
                    heightCm: data.heightCm,
                    currentWeightKg: data.currentWeightKg,
                    targetWeightKg: data.targetWeightKg
                }
            }
        );

        const outcome = await processAssessment(connection, assessmentId, userId);
        await connection.commit();
        return outcome;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

export const SubmitDiagnosisAnswerDAO = async (
    assessmentId,
    userId,
    factCode,
    answerValue
) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const assessment = await getAssessment(connection, assessmentId, userId, true);
        if (assessment.status !== "in_progress") {
            throw createError("Assessment tidak sedang berjalan.", 409);
        }

        // Pastikan backend sendiri masih meminta Fact yang dikirim client.
        const context = await loadDiagnosisContext(connection, assessment);
        if (context.outcome.status !== "needs_input" || !context.outcome.question) {
            throw createError("Engine tidak sedang meminta jawaban tambahan.", 409);
        }

        const requestedCode = normalizeCode(factCode);
        const expectedCode = normalizeCode(context.outcome.question.factCode);
        if (requestedCode !== expectedCode) {
            throw createError(
                `Fact yang diminta saat ini adalah ${context.outcome.question.factCode}.`,
                409
            );
        }

        const definition = await findFactDefinition(connection, requestedCode);
        const canonicalValue = canonicalizeAnswer(definition, answerValue);

        const [existing] = await connection.execute(
            `SELECT id
             FROM assessments_facts
             WHERE assessment_id = ?
               AND fact_definition_id = ?
               AND deleted_at IS NULL
             LIMIT 1`,
            [assessmentId, definition.id]
        );

        if (existing.length > 0) {
            await connection.execute(
                `UPDATE assessments_facts
                 SET value = ?, answered_at = NOW(), updated_at = NOW()
                 WHERE id = ?`,
                [canonicalValue, existing[0].id]
            );
        } else {
            await connection.execute(
                `INSERT INTO assessments_facts
                    (assessment_id, fact_definition_id, value, answered_at)
                 VALUES (?, ?, ?, NOW())`,
                [assessmentId, definition.id, canonicalValue]
            );
        }

        await logEvent(
            connection,
            userId,
            assessmentId,
            "answer_submitted",
            `User menjawab Fact ${definition.code}.`,
            {
                factDefinitionId: definition.id,
                factCode: definition.code,
                answerValue: canonicalValue
            }
        );

        const outcome = await processAssessment(connection, assessmentId, userId);
        await connection.commit();
        return outcome;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}