
import db from "../../db/index.js";

export const FetchDAO = async () => {
    const [rules] = await db.execute(`
        SELECT
            r.id,
            r.code,
            r.name,
            r.description,
            r.priority,
            r.group_operator AS groupOperator,
            r.is_active AS isActive,
            r.created_at,

            g.code AS goalCode,
            g.name AS goalName
        FROM rules r
        LEFT JOIN goals g
            ON g.id = r.goal_id
        ORDER BY r.priority DESC, r.id DESC
    `);

    if (rules.length === 0) {
        return [];
    }

    const ruleIds = rules.map(rule => rule.id);
    const rulePlaceholders = ruleIds.map(() => "?").join(",");

    const [groups] = await db.execute(`
        SELECT
            rg.id,
            rg.rule_id AS ruleId,
            rg.condition_operator AS groupOperator,
            rg.sort_order AS sortOrder
        FROM rule_condition_groups rg
        WHERE rg.rule_id IN (${rulePlaceholders})
        ORDER BY rg.rule_id, rg.sort_order
    `, ruleIds);

    const groupIds = groups.map(group => group.id);

    let conditions = [];

    if (groupIds.length > 0) {
        const groupPlaceholders = groupIds.map(() => "?").join(",");

        const [conditionRows] = await db.execute(`
            SELECT
                rc.id,
                rc.rule_group_id AS groupId,
                rc.operator,
                rc.expected_value AS expectedValue,
                rc.sort_order AS sortOrder,

                fd.code AS factId,
                fd.name AS factName
            FROM rule_conditions rc
            LEFT JOIN fact_definitions fd
                ON fd.id = rc.fact_definition_id
            WHERE rc.rule_group_id IN (${groupPlaceholders})
            ORDER BY rc.rule_group_id, rc.sort_order
        `, groupIds);

        conditions = conditionRows;
    }

    const [actionRows] = await db.execute(`
        SELECT
            ra.rule_id AS ruleId,
            a.code AS actionCode,
            a.name AS actionName,
            ra.sort_order AS sortOrder
        FROM rule_actions ra
        LEFT JOIN actions a
            ON a.id = ra.action_id
        WHERE ra.rule_id IN (${rulePlaceholders})
        ORDER BY ra.rule_id, ra.sort_order
    `, ruleIds);

    const ruleMap = new Map();

    rules.forEach(rule => {
        ruleMap.set(rule.id, {
            ...rule,
            conditionGroups: [],
            actions: []
        });
    });

    const groupMap = new Map();

    groups.forEach(group => {
        const groupData = {
            id: group.id,
            groupOperator: group.groupOperator,
            sortOrder: group.sortOrder,
            conditions: []
        };

        groupMap.set(group.id, groupData);

        const rule = ruleMap.get(group.ruleId);

        if (rule) {
            rule.conditionGroups.push(groupData);
        }
    });

    conditions.forEach(condition => {
        const group = groupMap.get(condition.groupId);

        if (group) {
            group.conditions.push({
                id: condition.id,
                factId: condition.factId,
                factName: condition.factName,
                operator: condition.operator,
                expectedValue: condition.expectedValue,
                sortOrder: condition.sortOrder
            });
        }
    });

    actionRows.forEach(action => {
        const rule = ruleMap.get(action.ruleId);

        if (rule) {
            rule.actions.push({
                code: action.actionCode,
                name: action.actionName,
                sortOrder: action.sortOrder
            });
        }
    });

    return Array.from(ruleMap.values());
}

export const CreateDAO = async (data) => {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [goalRows] = await connection.execute(
        `
        SELECT id
        FROM goals
        WHERE code = ?
        AND is_active = 1
        LIMIT 1
        `,
      [data.goalCode]
    );

    if (goalRows.length === 0) {
      throw Object.assign(
        new Error("Goal not found or inactive."),
        { statusCode: 400 }
      );
    }

    const goalId = goalRows[0].id;

    const [ruleResult] = await connection.execute(
        `
        INSERT INTO rules (
            code,
            name,
            goal_id,
            description,
            priority,
            group_operator
        )
        VALUES (?, ?, ?, ?, ?, ?)
        `,
        [
            data.code,
            data.name,
            goalId,
            data.description,
            Number(data.priority),
            data.groupOperator
        ]
    );

    const ruleId = ruleResult.insertId;

    for (const [groupIndex, group] of data.conditionGroups.entries()) {
      const [groupResult] = await connection.execute(
            `
            INSERT INTO rule_condition_groups (
                rule_id,
                condition_operator,
                sort_order
            )
            VALUES (?, ?, ?)
            `,
            [
                ruleId,
                group.conditionOperator,
                groupIndex + 1
            ]
      );

      const conditionGroupId = groupResult.insertId;

      for (const [conditionIndex, condition] of group.conditions.entries()) {
        const [factRows] = await connection.execute(
            `
            SELECT id
            FROM fact_definitions
            WHERE code = ?
            AND is_active = 1
            LIMIT 1
            `,
            [condition.factCode]
        );

        if (factRows.length === 0) {
          throw Object.assign(
            new Error(`Fact ${condition.factCode} not found or inactive.`),
            { statusCode: 400 }
          );
        }

        const factId = factRows[0].id;

        await connection.execute(
            `
            INSERT INTO rule_conditions (
                rule_group_id,
                fact_definition_id,
                operator,
                expected_value,
                sort_order
            )
            VALUES (?, ?, ?, ?, ?)
            `,
            [
                conditionGroupId,
                factId,
                condition.operator,
                condition.expectedValue,
                conditionIndex + 1
            ]
        );
      }
    }

    for (const [actionIndex, action] of data.actions.entries()) {
      const [actionRows] = await connection.execute(
            `
            SELECT id
            FROM actions
            WHERE code = ?
            AND is_active = 1
            LIMIT 1
            `,
            [action.actionCode]
      );

      if (actionRows.length === 0) {
        throw Object.assign(
          new Error(`Action ${action.actionCode} not found or inactive.`),
          { statusCode: 400 }
        );
      }

      const actionId = actionRows[0].id;

      await connection.execute(
            `
            INSERT INTO rule_actions (
                rule_id,
                action_id,
                sort_order
            )
            VALUES (?, ?, ?)
            `,
            [
            ruleId,
            actionId,
            actionIndex + 1
            ]
        );
    }

    await connection.commit();

    return {
      ruleId,
      ruleCode: data.code,
      message: "Rule created successfully."
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

const createError = (message, statusCode = 400) => {
    return Object.assign(new Error(message), { statusCode });
}

const getActiveIdByCode = async (connection, table, code, label) => {
    const [rows] = await connection.execute(
        `SELECT id FROM ${table} WHERE code = ? AND is_active = 1 LIMIT 1`,
        [code]
    );

    if (rows.length === 0) {
        throw createError(`${label} "${code}" tidak ditemukan atau tidak aktif.`);
    }

    return rows[0].id;
};

export const UpdateDAO = async (ruleId, data) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [existingRules] = await connection.execute(
            `SELECT id FROM rules WHERE id = ? FOR UPDATE`,
            [ruleId]
        );

        if (existingRules.length === 0) {
            throw createError("Rule tidak ditemukan.", 404);
        }

        const goalId = await getActiveIdByCode(
            connection,
            "goals",
            data.goalCode,
            "Goal"
        );

        await connection.execute(
            `UPDATE rules
             SET
                code = ?,
                name = ?,
                goal_id = ?,
                description = ?,
                priority = ?,
                group_operator = ?
             WHERE id = ?`,
            [
                data.code,
                data.name,
                goalId,
                data.description,
                data.priority,
                data.groupOperator,
                ruleId
            ]
        );

        const [oldGroups] = await connection.execute(
            `SELECT id FROM rule_condition_groups WHERE rule_id = ?`,
            [ruleId]
        );

        const oldGroupIds = oldGroups.map(group => group.id);

        if (oldGroupIds.length > 0) {
            const placeholders = oldGroupIds.map(() => "?").join(",");

            await connection.execute(
                `DELETE FROM rule_conditions
                 WHERE rule_group_id IN (${placeholders})`,
                oldGroupIds
            );
        }

        await connection.execute(
            `DELETE FROM rule_condition_groups WHERE rule_id = ?`,
            [ruleId]
        );

        await connection.execute(
            `DELETE FROM rule_actions WHERE rule_id = ?`,
            [ruleId]
        );

        for (let groupIndex = 0; groupIndex < data.conditionGroups.length; groupIndex++) {
            const group = data.conditionGroups[groupIndex];

            const [groupResult] = await connection.execute(
                `INSERT INTO rule_condition_groups
                    (rule_id, condition_operator, sort_order)
                 VALUES (?, ?, ?)`,
                [
                    ruleId,
                    group.conditionOperator,
                    group.sortOrder ?? groupIndex + 1
                ]
            );

            const groupId = groupResult.insertId;

            for (
                let conditionIndex = 0;
                conditionIndex < group.conditions.length;
                conditionIndex++
            ) {
                const condition = group.conditions[conditionIndex];

                const factDefinitionId = await getActiveIdByCode(
                    connection,
                    "fact_definitions",
                    condition.factCode,
                    "Fact"
                );

                await connection.execute(
                    `INSERT INTO rule_conditions (
                        rule_group_id,
                        fact_definition_id,
                        operator,
                        expected_value,
                        sort_order
                    )
                    VALUES (?, ?, ?, ?, ?)`,
                    [
                        groupId,
                        factDefinitionId,
                        condition.operator,
                        condition.expectedValue,
                        condition.sortOrder ?? conditionIndex + 1
                    ]
                );
            }
        }

        for (let index = 0; index < data.actions.length; index++) {
            const action = data.actions[index];

            const actionId = await getActiveIdByCode(
                connection,
                "actions",
                action.actionCode,
                "Action"
            );

            await connection.execute(
                `INSERT INTO rule_actions
                    (rule_id, action_id, sort_order)
                 VALUES (?, ?, ?)`,
                [
                    ruleId,
                    actionId,
                    action.sortOrder ?? index + 1
                ]
            );
        }

        await connection.commit();

        return {
            ruleId,
            ruleCode: data.code,
            message: "Rule successful updated."
        };

    } catch (error) {
        await connection.rollback();
        throw error;

    } finally {
        connection.release();
    }
}

export const DeleteDAO = async (ruleId) => {
    const connection = await db.getConnection();

    try {
        await connection.beginTransaction();

        const [rules] = await connection.execute(
            `SELECT id, code
             FROM rules
             WHERE id = ?
             FOR UPDATE`,
            [ruleId]
        );

        if (rules.length === 0) {
            throw createError("Rule tidak ditemukan.");
        }

        const [groups] = await connection.execute(
            `SELECT id
             FROM rule_condition_groups
             WHERE rule_id = ?`,
            [ruleId]
        );

        const groupIds = groups.map(group => group.id);

        if (groupIds.length > 0) {
            const placeholders = groupIds.map(() => "?").join(",");

            await connection.execute(
                `DELETE FROM rule_conditions
                 WHERE rule_group_id IN (${placeholders})`,
                groupIds
            );
        }

        await connection.execute(
            `DELETE FROM rule_condition_groups
             WHERE rule_id = ?`,
            [ruleId]
        );

        await connection.execute(
            `DELETE FROM rule_actions
             WHERE rule_id = ?`,
            [ruleId]
        );

        await connection.execute(
            `DELETE FROM rules
             WHERE id = ?`,
            [ruleId]
        );

        await connection.commit();

        return {
            ruleId,
            ruleCode: rules[0].rule_code,
            message: "Rule successful deleted."
        };

    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}