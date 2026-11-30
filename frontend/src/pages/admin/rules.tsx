import React, { useEffect, useState } from "react";
import AdminLayout from "../../components/layouts/admin/AdminLayout";
import { Notification } from "@/components/notification";

type ConditionProps = {
  id: string;
  factId: string;
  operator: string;
  expectedValue: string;
}

type ConditionGroupProps = {
  id: string;
  groupOperator: "AND" | "OR";
  conditions: ConditionProps[];
};

interface CategoryProps {
  id: string;
  name: string;
}

type FactDataType =
  | "number"
  | "text"
  | "select"
  | "boolean"
  | "date";

interface FactProps {
  code: string;
  name: string;
  description: string | null;
  questionText: string;
  dataType: FactDataType;
  unit: string | null;
  inputOptions: string[] | null;
  isActive: number;
}

interface GoalProps {
  code: string;
  category_id: string;
  category_name: string;
  name: string;
  isActive: number;
}

interface ActionProps {
  code: string;
  name: string;
  description: string;
  isActive: number;
}

export const RulesAndFactsPage: React.FC = () => {
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [modalDeleteTitle, setModalDeleteTitle] = useState<string>("");
  const [categoryData, setCategoryData] = useState<CategoryProps[]>([]);

  // START: Declaration modal open
  const [isModalRuleOpen, setIsModalRuleOpen] = useState<boolean>(false);
  const [isModalFactOpen, setIsModalFactOpen] = useState<boolean>(false);
  const [isModalGoalOpen, setIsModalGoalOpen] = useState<boolean>(false);
  const [isModalActionOpen, setIsModalActionOpen] = useState<boolean>(false);
  const [isModalDeleteOpen, setIsModalDeleteOpen] = useState<boolean>(false);
  // END: Declaration modal open

  // START: Declaration for facts
  const [factData, setFactData] = useState<FactProps[]>([]);
  const [factName, setFactName] = useState<string>("");
  const [questionText, setQuestionText] = useState<string>("");
  const [factDescription, setFactDescription] = useState<string | null>(null);
  const [factStatus, setFactStatus] = useState<string | null>(null);
  const [selectedFactCode, setSelectedFactCode] = useState<string | null>(null);
  const [factCount, setFactCount] = useState<number>(0);
  const [factLastAdded, setFactLastAdded] = useState<string>("");
  const [factModalLabel, setFactModalLabel] = useState<string>("");
  const [factDataType, setFactDataType] = useState<FactProps["dataType"]>("text");
  const [factUnit, setFactUnit] = useState<string>("");
  const [factInputOptions, setFactInputOptions] = useState<string[]>([]);
  // END: Declaration for facts
  
  // START: Declaration for goals
  const [goalData, setGoalData] = useState<GoalProps[]>([]);
  const [goalName, setGoalName] = useState<string>("");
  const [goalCategory, setGoalCategory] = useState<string>("");
  const [goalStatus, setGoalStatus] = useState<string | null>(null);
  const [selectedGoalCode, setSelectedGoalCode] = useState<string | null>(null);
  const [goalCount, setGoalCount] = useState<number>(0);
  const [goalLatestAdded, setGoalLatestAdded] = useState<string>("");
  const [goalModalLabel, setGoalModalLabel] = useState<string>("");
  // END: Declaration for goals

  // START: Declaration for actions
  const [actionData, setActionData] = useState<ActionProps[]>([]);
  const [actionName, setActionName] = useState<string>("");
  const [actionDescription, setActionDescription] = useState<string | null>(null);
  const [actionStatus, setActionStatus] = useState<string | null>(null);
  const [selectedActionCode, setSelectedActionCode] = useState<string | null>(null);
  const [actionCount, setActionCount] = useState<number>(0);
  const [actionLatestAdded, setActionLatestAdded] = useState<string>("");
  const [actionModalLabel, setActionModalLabel] = useState<string>("");
  // END: Declaration for actions

  // START: Declaration for rules
  const createCondition = (): ConditionProps => ({
    id: crypto.randomUUID(),
    factId: "",
    operator: "",
    expectedValue: "",
  });

  const createConditionGroup = (): ConditionGroupProps => ({
    id: crypto.randomUUID(),
    groupOperator: "AND",
    conditions: [createCondition()]
  });

  const [conditionGroups, setConditionGroups] = useState<ConditionGroupProps[]>(() => [
    createConditionGroup()
  ]);

  const [rulesData, setRulesData] = useState([]);
  const [ruleCode, setRuleCode] = useState<string>("");
  const [ruleName, setRuleName] = useState<string>("");
  const [ruleGoal, setRuleGoal] = useState<string>("");
  const [ruleDescription, setRuleDescription] = useState<string | null>(null);
  const [rulePriority, setRulePriority] = useState<number>(0);
  const [ruleOperator, setRuleOperator] = useState<"AND" | "OR">("AND");
  const [selectedActions, setSelectedActions] = useState<string[]>([]);
  const [selectedRuleId, setSelectedRuleId] = useState<number | null>(null);
  const [ruleCount, setRuleCount] = useState<number>(0);
  // END: Declaration for rules

  // START: Fetch category
  const fetchCategory = async () => {
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/category/fetch`
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }
      
      setCategoryData(result);
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    }
  }
  // END: Fetch category

  // START: Fetch fact
  const fetchFact = async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/fact/fetch`
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      if(result.length > 0) {
        setFactLastAdded(
          new Date(result[0].created_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "2-digit"
          })
        );
      }

      setFactCount(result.length);
      setFactData(
        result.map((item: any) => ({
          ...item,
          questionText: item.question_text,
          dataType: item.data_type,
          unit: item.unit,
          inputOptions: item.input_options,
          isActive: item.is_active,
        }))
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Fetch fact

  // START: Create fact
  const handleAddFact = async () => {
    setIsLoading(true);

    if(!factName) {
      Notification(
        "Fact name cannot be empty.",
        "warning",
        false
      );

      return;
    }

    if(!questionText) {
      Notification(
        "Question cannot be empty.",
        "warning",
        false
      );

      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/fact/create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include",
          body: JSON.stringify({
            name: factName,
            question: questionText,
            description: factDescription,
            dataType: factDataType,
            unit: factUnit || null,
            inputOptions:
              factDataType === "select"
                ? factInputOptions
                : null
                    })
                  }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );
        
        return;
      }

      await fetchFact();

      clearFact();
      setIsModalFactOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Create fact

  // START: Update fact
  const handleUpdateFact = async () => {
    setIsLoading(true);

    if(!factName) {
      Notification(
        "Fact name cannot be empty.",
        "warning",
        false
      );

      return;
    }

    if(!questionText) {
      Notification(
        "Question cannot be empty.",
        "warning",
        false
      );

      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/fact/update/${selectedFactCode}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include",
          body: JSON.stringify({
            name: factName,
            questionText,
            description: factDescription,
            isActive: factStatus,
            dataType: factDataType,
            unit: factUnit || null,
            inputOptions:
              factDataType === "select"
                ? factInputOptions
                : null
                    })
                  }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchFact();

      clearFact();
      setIsModalFactOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  } 
  // END: Update fact

  // START: Delete fact
  const handleDeleteFact = async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/fact/delete/${selectedFactCode}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include"
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchFact();

      clearFact();
      setIsModalDeleteOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(true);
    }
  }
  // END: Delete fact

  // START: Fetch goal
  const fetchGoal = async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/goal/fetch`
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      if(result.length > 0) {
        setGoalLatestAdded(
          new Date(result[0].created_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "2-digit"
          })
        )
      }

      setGoalCount(result.length);
      setGoalData(
        result.map(({is_active, ...item}: any) => ({
          ...item,
          isActive: is_active
        }))
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Fetch goal

  // START: Create goal
  const handleAddGoal = async () => {
    setIsLoading(true);
    
    if(!goalName) {
      Notification(
        "Goal name cannot be empty.",
        "warning",
        false
      );
      
      return;
    }

    if(!goalCategory) {
      Notification(
        "Goal category cannot be empty.",
        "warning",
        false
      );
      
      return;
    }

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/goal/create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include",
          body: JSON.stringify({
            name: goalName,
            category: goalCategory
          })
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchGoal();

      clearGoal();
      setIsModalGoalOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Create goal

  // START: Update goal
  const handleUpdateGoal = async () => {
    setIsLoading(true);

    if(!goalName) {
      Notification(
        "Goal name cannot be empty.",
        "warning",
        false
      );
      
      return;
    }

    if(!goalCategory) {
      Notification(
        "Goal category cannot be empty.",
        "warning",
        false
      );
      
      return;
    }
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/goal/update/${selectedGoalCode}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            name: goalName,
            category: goalCategory,
            isActive: goalStatus
          })
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchGoal();

      clearGoal();
      setIsModalGoalOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Update goal

  // START: Delete goal
  const handleDeleteGoal = async () => {
    setIsLoading(true);
    
    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/goal/delete/${selectedGoalCode}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include"
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchGoal();

      setIsModalDeleteOpen(false);
      setSelectedGoalCode(null);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Delete goal

  // START: Fetch action
  const fetchAction = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/action/fetch`
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      if(result.length > 0) {
        setActionLatestAdded(
          new Date(result[0].created_at).toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "2-digit"
          })
        );
      }
      setActionCount(result.length);
      setActionData(
        result.map(({ is_active, ...item }: any) => ({
          ...item,
          isActive: is_active
        }))
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Fetch action

  // START: Create action
  const handleAddAction = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/action/create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            name: actionName,
            description: actionDescription
          })
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchAction();

      clearAction();
      setIsModalActionOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Create action

  // START: Update action
  const handleUpdateAction = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/action/update/${selectedActionCode}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json"
          },
          credentials: "include",
          body: JSON.stringify({
            name: actionName,
            description: actionDescription,
            isActive: actionStatus
          })
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchAction();

      clearAction();
      setIsModalActionOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Update action

  // START: Delete action
  const handleDeleteAction = async () => {
    setIsLoading(true);

    try {
      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/action/delete/${selectedActionCode}`,
        {
          method: "DELETE",
          credentials: "include"
        }
      );

      const result = await response.json();

      if(!response.ok) {
        Notification(
          result,
          "error",
          false
        );

        return;
      }

      await fetchAction();

      clearAction();
      setIsModalDeleteOpen(false);

      Notification(
        result,
        "success",
        false
      );
    } catch (error: any) {
      Notification(
        error.message,
        "error",
        false
      );
    } finally {
      setIsLoading(false);
    }
  }
  // END: Delete action

  // START: Fetch rules
  const fetchRules = async () => {
    try {
        const response = await fetch(
            `${import.meta.env.VITE_API_URL}/rules/fetch`
        );

        const result = await response.json();

        if (!response.ok) {
            Notification(
              result,
              "error",
              false
            );

            return;
        }

        const data = Array.isArray(result)
            ? result
            : result.data ?? [];

        setRulesData(data);
        setRuleCount(data.length);
    } catch (error: any) {
        Notification(
          error.mesage,
          "error",
          false
        );
    }
  }
  // END: Fetch rules

  // START: Create rules
  const validateConditionTypes = (): boolean => {
    for (const group of conditionGroups) {
      for (const condition of group.conditions) {
        const fact = getSelectedFact(
          condition.factId
        );

        if (!fact) {
          Notification(
            "Selected Fact is invalid.",
            "warning",
            false
          );
          return false;
        }

        const allowedOperators = getAllowedOperators(
          fact.dataType
        );

        if (!allowedOperators.includes(condition.operator)) {
          Notification(
            `Operator ${condition.operator} tidak valid untuk Fact ${fact.name}.`,
            "warning",
            false
          );
          return false;
        }

        if (
          fact.dataType === "number" &&
          !Number.isFinite(Number(condition.expectedValue))
        ) {
          Notification(
            `Expected Value untuk ${fact.name} harus berupa angka.`,
            "warning",
            false
          );
          return false;
        }

        if (
          fact.dataType === "select" &&
          !fact.inputOptions?.includes(condition.expectedValue)
        ) {
          Notification(
            `Expected Value untuk ${fact.name} tidak valid.`,
            "warning",
            false
          );
          return false;
        }

        if (
          fact.dataType === "boolean" &&
          !["true", "false"].includes(condition.expectedValue)
        ) {
          Notification(
            `Expected Value untuk ${fact.name} harus Yes atau No.`,
            "warning",
            false
          );
          return false;
        }
      }
    }

    return true;
  }

  const handleCreateRule = async (
    e: React.FormEvent<HTMLFormElement>
  ) => {
    e.preventDefault();

    if (
      !ruleCode.trim() ||
      !ruleName.trim() ||
      !ruleGoal ||
      !ruleDescription?.trim() ||
      rulePriority < 1
    ) {
      Notification(
        "Please complete all rule information.",
        "warning",
        false
      );
      return;
    }

    if (conditionGroups.length === 0) {
      Notification(
        "Please add at least one condition group.",
        "warning",
        false
      );
      return;
    }

    const hasInvalidCondition = conditionGroups.some(
      (group) =>
        group.conditions.length === 0 ||
        group.conditions.some(
          (condition) =>
            !condition.factId ||
            !condition.operator ||
            !condition.expectedValue.trim()
        )
    );

    if (hasInvalidCondition) {
      Notification(
        "Please complete all conditions.",
        "warning",
        false
      );
      return;
    }

    if (!validateConditionTypes()) {
      return;
    }

    if (selectedActions.length === 0) {
      Notification(
        "Please select at least one action.",
        "warning",
        false
      );
      return;
    }

    const payload = {
      code: ruleCode.trim(),
      name: ruleName.trim(),
      goalCode: ruleGoal,
      description: ruleDescription.trim(),
      priority: rulePriority,
      groupOperator: ruleOperator,
      conditionGroups: conditionGroups.map(
        (group, groupIndex) => ({
          conditionOperator: group.groupOperator,
          sortOrder: groupIndex + 1,

          conditions: group.conditions.map(
            (condition, conditionIndex) => ({
              factCode: condition.factId,

              operator: condition.operator,
              expectedValue: condition.expectedValue.trim(),
              sortOrder: conditionIndex + 1,
            })
          ),
        })
      ),

      actions: selectedActions.map(
        (actionCode, index) => ({
          actionCode,
          sortOrder: index + 1,
        })
      ),
    }

    try {
      setIsLoading(true);

      const response = await fetch(
        `${import.meta.env.VITE_API_URL}/rules/create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          credentials: "include",
          body: JSON.stringify(payload),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(
          result.message || "Failed to create rule."
        );
      }

      await fetchRules();

      Notification(
        result.message || "Rule successful created.",
        "success",
        false
      );

      resetRuleForm();
      setIsModalRuleOpen(false);
    } catch (error) {
      console.error("CREATE RULE ERROR:", error);

      Notification(
        error instanceof Error
          ? error.message
          : "Something went wrong.",
        "error",
        false
      );

    } finally {
      setIsLoading(false);
    }
  }
  // END: Create rules

  // START: Update rules
  const handleUpdateRule = async (
      e: React.FormEvent<HTMLFormElement>
  ) => {
      e.preventDefault();

      if (selectedRuleId === null) return;

      if (
          !ruleCode.trim() ||
          !ruleName.trim() ||
          !ruleGoal ||
          !ruleDescription?.trim() ||
          rulePriority < 1
      ) {
          Notification(
              "Please complete all rule information.",
              "warning",
              false
          );
          return;
      }

      if (
          conditionGroups.length === 0 ||
          conditionGroups.some(
              group =>
                  group.conditions.length === 0 ||
                  group.conditions.some(
                      condition =>
                          !condition.factId ||
                          !condition.operator ||
                          !condition.expectedValue.trim()
                  )
          )
      ) {
          Notification(
              "Please complete all conditions.",
              "warning",
              false
          );
          return;
      }

      if (!validateConditionTypes()) {
        return;
      }

      if (selectedActions.length === 0) {
          Notification(
              "Please select at least one action.",
              "warning",
              false
          );
          return;
      }

      const payload = {
          code: ruleCode.trim(),
          name: ruleName.trim(),
          goalCode: ruleGoal,
          description: ruleDescription.trim(),
          priority: rulePriority,
          groupOperator: ruleOperator,

          conditionGroups: conditionGroups.map((group, index) => ({
              conditionOperator: group.groupOperator,
              sortOrder: index + 1,

              conditions: group.conditions.map((condition, i) => ({
                  factCode: condition.factId,
                  operator: condition.operator,
                  expectedValue: condition.expectedValue.trim(),
                  sortOrder: i + 1
              }))
          })),

          actions: selectedActions.map((actionCode, index) => ({
              actionCode,
              sortOrder: index + 1
          }))
      };

      try {
          setIsLoading(true);

          const response = await fetch(
              `${import.meta.env.VITE_API_URL}/rules/update/${selectedRuleId}`,
              {
                  method: "PUT",
                  headers: {
                      "Content-Type": "application/json"
                  },
                  credentials: "include",
                  body: JSON.stringify(payload)
              }
          );

          const result = await response.json();

          if (!response.ok) {
              throw new Error(result.message || "Failed to update rule.");
          }

          await fetchRules();

          resetRuleForm();
          setSelectedRuleId(null);
          setIsModalRuleOpen(false);

          Notification(
              result.message || "Rule successful updated.",
              "success",
              false
          );

      } catch (error) {
          Notification(
              error instanceof Error
                  ? error.message
                  : "Something went wrong.",
              "error",
              false
          );

      } finally {
          setIsLoading(false);
      }
  }
  // END: Update rules

  // START: Delete rules
  const handleDeleteRule = async (ruleId: number) => {
    try {
        setIsLoading(true);

        const response = await fetch(
            `${import.meta.env.VITE_API_URL}/rules/delete/${ruleId}`,
            {
                method: "DELETE",
                credentials: "include"
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Failed to delete rule.");
        }

        await fetchRules();

        setIsModalDeleteOpen(false);
        setModalDeleteTitle("");
        setSelectedRuleId(null);

        Notification(
            result.message || "Rule successful deleted.",
            "success",
            false
        );
    } catch (error) {
        Notification(
            error instanceof Error
                ? error.message
                : "Something went wrong.",
            "error",
            false
        );
    } finally {
        setIsLoading(false);
    }
  }
  // END: Delete rules

  // START: Clear function
  function clearFact() {
    setFactName("");
    setFactDescription("");
    setQuestionText("");
    setFactStatus("");
    setFactDataType("text");
    setFactUnit("");
    setFactInputOptions([""]);
    setSelectedFactCode(null);
  }

  function clearGoal() {
    setGoalName("");
    setGoalCategory("");
    setGoalStatus("");
    setSelectedGoalCode(null);
  }

  function clearAction() {
    setActionName("");
    setActionDescription("");
    setActionStatus("");
    setSelectedActionCode(null);
  }
  // END: Clear function

  // START: Update handle function
  const handleOpenCreateRule = () => {
    setSelectedRuleId(null);
    resetRuleForm();
    setIsModalRuleOpen(true);
  }

  const handleOpenUpdateRule = (rule: any) => {
    setSelectedRuleId(rule.id);

    setRuleCode(rule.code ?? "");
    setRuleName(rule.name ?? "");
    setRuleGoal(rule.goalCode ?? "");
    setRuleDescription(rule.description ?? "");
    setRulePriority(Number(rule.priority ?? 1));
    setRuleOperator(rule.groupOperator ?? "AND");

    setConditionGroups(
        (rule.conditionGroups ?? []).map((group: any) => ({
            id: crypto.randomUUID(),
            groupOperator: group.groupOperator ?? "AND",

            conditions: (group.conditions ?? []).map((condition: any) => ({
                id: crypto.randomUUID(),
                factId: String(condition.factId ?? ""),
                operator: condition.operator ?? "",
                expectedValue: String(condition.expectedValue ?? "")
            }))
        }))
    );

    setSelectedActions(
        (rule.actions ?? []).map((action: any) =>
            String(action.code ?? action.actionCode)
        )
    );

    setIsModalRuleOpen(true);
  }

  function handleUpdateFactModal(
    name: string,
    description: string,
    question: string,
    isActive: number,
    dataType: FactDataType,
    unit: string | null,
    inputOptions: string[] | null
  ) {
    const status = isActive === 0
      ? "in_active"
      : "active";

    setFactName(name);
    setFactDescription(description);
    setQuestionText(question);
    setFactStatus(status);

    setFactDataType(dataType);
    setFactUnit(unit ?? "");
    setFactInputOptions(
      inputOptions?.length ? inputOptions : [""]
    );

    setIsModalFactOpen(true);
  }

  function handleUpdateGoalModal(
    name: string,
    category: string,
    isActive: number
  ) {
    const status = isActive === 0 ? "in_active" : "active";

    setGoalName(name);
    setGoalCategory(category);
    setGoalStatus(status);
    setIsModalGoalOpen(true);
  }

  function handleUpdateActionModal(
    name: string,
    description: string,
    isActive: number
  ) {
    const status = isActive === 0 ? "in_active" : "active";

    setActionName(name);
    setActionDescription(description);
    setActionStatus(status);
    setIsModalActionOpen(true);
  }
  // END: Update handle function

  // START: Form wizard
  const appendConditionHTML = (groupId: string) => {
    setConditionGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
            ...group,
            conditions: [
              ...group.conditions,
              createCondition()
            ]
          }
        : group
      )
    );
  }

  const appendConditionGroupHTML = () => {
    setConditionGroups((prev) => [
        ...prev,
        createConditionGroup()
    ])
  }

  const removeConditionHTML = (groupId: string, conditionId: string) => {
    setConditionGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
              ...group,
              conditions: group.conditions.filter(
                (condition) => condition.id !== conditionId
              )
            }
          : group
      )
    );
  }

  const removeConditionGroupHTML = (id: string) => {
    setConditionGroups((prev) =>
      prev.filter((conditionGroup) => conditionGroup.id !== id)  
    );
  }

  const updateConditionHTML = (
    groupId: string,
    conditionId: string,
    field: keyof ConditionProps,
    value: string
  ) => {
    setConditionGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
              ...group,
              conditions: group.conditions.map((condition) =>
                condition.id === conditionId
                  ? { ...condition, [field]: value }
                  : condition
              )
            }
          : group
      )
    );
  }

  const updateGroupOperator = (
    groupId: string,
    value: "AND" | "OR"
  ) => {
    setConditionGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? { ...group, groupOperator: value }
          : group
      )
    );
  }

  const handleActionChange = (actionId: string) => {
    setSelectedActions((prev) =>
      prev.includes(actionId)
        ? prev.filter((id) => id !== actionId)
        : [...prev, actionId]
    );
  }

  const resetRuleForm = () => {
    setRuleCode("");
    setRuleName("");
    setRuleGoal("");
    setRuleDescription("");
    setRulePriority(1);

    // Reset Rule Operator
    setRuleOperator("AND");

    // Reset Condition Groups
    setConditionGroups([
      createConditionGroup()
    ]);

    // Reset Actions
    setSelectedActions([]);
  }
  // END: Form wizard

  const getAllowedOperators = (
    dataType?: FactDataType
  ): string[] => {
    switch (dataType) {
      case "number":
        return ["=", "!=", ">", "<", ">=", "<="];

      case "text":
      case "select":
      case "boolean":
      case "date":
        return ["=", "!="];

      default:
        return [];
    }
  }

  const getSelectedFact = (factCode: string) => {
    return factData.find(
      (fact) => fact.code === factCode
    );
  }

  const handleConditionFactChange = (
    groupId: string,
    conditionId: string,
    factCode: string
  ) => {
    setConditionGroups((prev) =>
      prev.map((group) =>
        group.id === groupId
          ? {
              ...group,
              conditions: group.conditions.map(
                (condition) =>
                  condition.id === conditionId
                    ? {
                        ...condition,
                        factId: factCode,
                        operator: "",
                        expectedValue: ""
                      }
                    : condition
              )
            }
          : group
      )
    );
  }

  const handleAddFactOption = () => {
    setFactInputOptions((prev) => [...prev, ""]);
  }

  const handleChangeFactOption = (
    index: number,
    value: string
  ) => {
    setFactInputOptions((prev) =>
      prev.map((option, i) =>
        i === index ? value : option
      )
    );
  }

  const handleRemoveFactOption = (index: number) => {
    setFactInputOptions((prev) =>
      prev.filter((_, i) => i !== index)
    );
  }

  useEffect(() => {
    fetchCategory();
    fetchFact();
    fetchGoal();
    fetchAction();
    fetchRules();
  }, []);

  return (
    <AdminLayout>
      <div className="mx-auto max-w-330 space-y-6">
        {/* Top Page Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5D7366]">
              Knowledge That Cares
            </p>
            <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#182B20] sm:text-[36px]">
              Rules &amp; facts
            </h1>
            <p className="mt-1 text-xs text-[#5A6560] sm:text-sm">
              Keep your nutrition knowledge clear, consistent, and ready for expert review.
            </p>
          </div>
        </div>

        {/* 4 Summary Metric Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {/* {summaryMetrics.map((item) => (
            <div
              key={item.label}
              className="rounded-2xl border border-stone-200/90 bg-white p-5 transition-shadow hover:shadow-2xs"
            >
              <p className="text-xs font-medium text-[#5A6560]">{item.label}</p>
              <p className="mt-3 font-serif text-3xl font-normal text-[#182B20]">{item.value}</p>
              <p className="mt-2.5 text-[11px] text-[#7D8A83]">{item.subtitle}</p>
            </div>
          ))} */}
        </div>

        {/* START: Section facts */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-6">
          {/* Card Header */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-serif text-xl font-normal text-[#182B20]">Manage Facts</h2>
              <p className="mt-0.5 text-xs text-[#7D8A83]">
                {factCount > 1 ? `${factCount} facts` : `${factCount} fact`} {factLastAdded === "" || `· Last added ${factLastAdded}`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-1.5 text-xs font-medium text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
              >
                <option value="all">Filter</option>
                <option value="Published">Active</option>
                <option value="In review">In Active</option>
              </select>
              
              <button
                type="button"
                onClick={() => {
                  setIsModalFactOpen(true);
                  setFactModalLabel("Add");
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2C4C3B] px-4 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#213A2D]"
              >
              <span>+</span>
              <span>Add fact</span>
            </button>
            </div>
          </div>

          {/* Facts Table */}
          <div className="mt-5 overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-y border-stone-200/80 text-[10px] font-semibold uppercase tracking-wider text-[#7D8A83]">
                  <th className="py-3 pr-4 pl-2">Fact ID</th>
                  <th className="py-3 pr-4">Name</th>
                  <th className="py-3 pr-4">Question</th>
                  <th className="py-3 pr-4">Description</th>
                  <th className="py-3 pr-4">Data Type</th>
                  <th className="py-3 pr-4">Unit</th>
                  <th className="py-3 pr-4">Input Options</th>
                  <th className="py-3 pr-4">Status</th>
                  <th className="py-3 pr-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-xs">
                {factData.length > 0 ? (
                  factData.map((item) => (
                    <tr
                      key={item.code}
                      className={`cursor-pointer transition-colors hover:bg-[#FAF9F6]`}
                    >
                      <td className="py-3.5 pr-4 pl-2 font-semibold whitespace-nowrap text-[#3A5446]">
                        {item.code}
                      </td>
                      <td className="py-3.5 pr-4 font-semibold text-[#182B20]">{item.name}</td>
                      <td className="py-3.5 pr-4 whitespace-nowrap font-semibold text-[#182B20]">
                        {item.questionText}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap font-semibold text-[#182B20]">
                        {item.description || "-"}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap font-semibold text-[#182B20]">
                        {item.dataType}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap font-semibold text-[#182B20]">
                        {item.unit || "-"}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap font-semibold text-[#182B20]">
                        {item.inputOptions?.join(" | ") || "-"}
                      </td>
                      <td className="py-3.5 pr-4 whitespace-nowrap">
                        {item.isActive === 1 ?
                            <span className="bg-[#2C4C3B] py-2 px-2 text-white rounded-2xl w-20 text-center">Active</span> :
                            <span className="bg-[#E7ECE2] py-2 px-2 text-bg-[#2C4C3B] rounded-2xl w-20 text-center">In Active</span>
                          }
                      </td>
                      <td className="py-3.5 flex gap-2 justify-end text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFactCode(item.code);
                            setFactModalLabel("Edit");
                            handleUpdateFactModal(
                              item.name,
                              item.description ?? "",
                              item.questionText,
                              item.isActive,
                              item.dataType,
                              item.unit,
                              item.inputOptions
                            );
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2C4C3B] hover:underline"
                        >
                          <span>Edit</span>
                          <span aria-hidden="true">→</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFactCode(item.code);
                            setModalDeleteTitle("fact");
                            setIsModalDeleteOpen(true);
                          }}
                          className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2C4C3B] hover:underline"
                        >
                          <span>Delete</span>
                          <span aria-hidden="true">→</span>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="py-3.5 text-center whitespace-nowrap">No Records.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 text-[11px] text-[#7D8A83]">
            <span>Showing 1 of 24 rules</span>
            <div className="flex items-center gap-1">
              <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                &lt;
              </button>
              <button
                type="button"
                className="rounded-md bg-[#E6EDE4] px-2.5 py-1 font-semibold text-[#2C4C3B]"
              >
                1
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                2
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                3
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                4
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                5
              </button>
              <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                &gt;
              </button>
            </div>
          </div>
        </div>
        {/* END: Section facts */}

        {/* START: Section goals and actions */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {/* START: Section goals */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6">
            {/* Card Header */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-serif text-xl font-normal text-[#182B20]">Manage Goals</h2>
                <p className="mt-0.5 text-xs text-[#7D8A83]">
                  {goalCount > 1 ? `${goalCount} goals` : `${goalCount} goal`} {goalLatestAdded === "" || `· Last added ${goalLatestAdded}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  aria-label="Filter by category"
                  className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-1.5 text-xs font-medium text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                >
                  <option value="all">All categories</option>
                  <option value="Recipe safety">Recipe safety</option>
                  <option value="Nutrition plans">Nutrition plans</option>
                  <option value="Diagnosis">Diagnosis</option>
                  <option value="Member care">Member care</option>
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-1.5 text-xs font-medium text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                >
                  <option value="all">Filter</option>
                  <option value="Published">Active</option>
                  <option value="In review">In Active</option>
                </select>
                
                <button
                  type="button"
                  onClick={() => {
                    setIsModalGoalOpen(true);
                    clearGoal();
                    setGoalModalLabel("Add");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2C4C3B] px-4 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#213A2D]"
                >
                <span>+</span>
                <span>Add goal</span>
              </button>
              </div>
            </div>

            {/* Goals Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-y border-stone-200/80 text-[10px] font-semibold uppercase tracking-wider text-[#7D8A83]">
                    <th className="py-3 pr-4 pl-2">Goal Code</th>
                    <th className="py-3 pr-4 pl-2">Category</th>
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {goalData.length > 0 ? (
                    goalData.map((item) => (
                      <tr
                        key={item.code}
                        className={`cursor-pointer transition-colors hover:bg-[#FAF9F6]`}
                      >
                        <td className="py-3.5 pr-4 pl-2 font-semibold whitespace-nowrap text-[#3A5446]">
                          {item.code}
                        </td>
                        <td className="py-3.5 pr-4 font-semibold text-[#182B20]">{item.category_name}</td>
                        <td className="py-3.5 pr-4 font-semibold text-[#182B20]">{item.name}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {item.isActive === 1 ?
                              <span className="bg-[#2C4C3B] py-2 px-2 text-white rounded-2xl w-20 text-center">Active</span> :
                              <span className="bg-[#E7ECE2] py-2 px-2 text-bg-[#2C4C3B] rounded-2xl w-20 text-center">In Active</span>
                            }
                        </td>
                        <td className="py-3.5 flex gap-2 justify-end text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearGoal();
                              setSelectedGoalCode(item.code);
                              setGoalModalLabel("Edit");
                              handleUpdateGoalModal(
                                item.name,
                                item.category_id,
                                item.isActive
                              )
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2C4C3B] hover:underline"
                          >
                            <span>Edit</span>
                            <span aria-hidden="true">→</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedGoalCode(item.code);
                              setModalDeleteTitle("goal");
                              setIsModalDeleteOpen(true);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2C4C3B] hover:underline"
                          >
                            <span>Delete</span>
                            <span aria-hidden="true">→</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-3.5 text-center whitespace-nowrap">No records.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 text-[11px] text-[#7D8A83]">
              <span>Showing 1 of 24 rules</span>
              <div className="flex items-center gap-1">
                <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                  &lt;
                </button>
                <button
                  type="button"
                  className="rounded-md bg-[#E6EDE4] px-2.5 py-1 font-semibold text-[#2C4C3B]"
                >
                  1
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  2
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  3
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  4
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  5
                </button>
                <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                  &gt;
                </button>
              </div>
            </div>
          </div>
          {/* END: Section goals */}

          {/* START: Section actions */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-6">
            {/* Card Header */}
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div>
                <h2 className="font-serif text-xl font-normal text-[#182B20]">Manage Actions</h2>
                <p className="mt-0.5 text-xs text-[#7D8A83]">
                  {actionCount > 1 ? `${actionCount} actions` : `${actionCount} action`} {actionLatestAdded === "" || `· Last added ${actionLatestAdded}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  aria-label="Filter by status"
                  className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-1.5 text-xs font-medium text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                >
                  <option value="all">Filter</option>
                  <option value="Published">Active</option>
                  <option value="In review">In Active</option>
                </select>
                
                <button
                  type="button"
                  onClick={() => {
                    setIsModalActionOpen(true);
                    clearAction();
                    setActionModalLabel("Add");
                  }}
                  className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2C4C3B] px-4 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#213A2D]"
                >
                <span>+</span>
                <span>Add action</span>
              </button>
              </div>
            </div>

            {/* Action Table */}
            <div className="mt-5 overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-y border-stone-200/80 text-[10px] font-semibold uppercase tracking-wider text-[#7D8A83]">
                    <th className="py-3 pr-4 pl-2">Action Code</th>
                    <th className="py-3 pr-4">Name</th>
                    <th className="py-3 pr-4">Description</th>
                    <th className="py-3 pr-4">Status</th>
                    <th className="py-3 pr-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {actionData.length > 0 ? (
                    actionData.map((item) => (
                      <tr
                        key={item.code}
                        className={`cursor-pointer transition-colors hover:bg-[#FAF9F6]`}
                      >
                        <td className="py-3.5 pr-4 pl-2 font-semibold whitespace-nowrap text-[#3A5446]">
                          {item.code}
                        </td>
                        <td className="py-3.5 pr-4 font-semibold text-[#182B20]">{item.name}</td>
                        <td className="py-3.5 pr-4 font-semibold text-[#182B20]">{item.description || "-"}</td>
                        <td className="py-3.5 pr-4 whitespace-nowrap">
                          {item.isActive === 1 ?
                              <span className="bg-[#2C4C3B] py-2 px-2 text-white rounded-2xl w-20 text-center">Active</span> :
                              <span className="bg-[#E7ECE2] py-2 px-2 text-bg-[#2C4C3B] rounded-2xl w-20 text-center">In Active</span>
                            }
                        </td>
                        <td className="py-3.5 flex gap-2 justify-end text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              clearGoal();
                              setSelectedActionCode(item.code);
                              setActionModalLabel("Edit");
                              handleUpdateActionModal(
                                item.name,
                                item.description ?? "",
                                item.isActive
                              )
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2C4C3B] hover:underline"
                          >
                            <span>Edit</span>
                            <span aria-hidden="true">→</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedActionCode(item.code);
                              setModalDeleteTitle("action");
                              setIsModalDeleteOpen(true);
                            }}
                            className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#2C4C3B] hover:underline"
                          >
                            <span>Delete</span>
                            <span aria-hidden="true">→</span>
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="py-3.5 text-center whitespace-nowrap">No records.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Footer */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 text-[11px] text-[#7D8A83]">
              <span>Showing 1 of 24 rules</span>
              <div className="flex items-center gap-1">
                <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                  &lt;
                </button>
                <button
                  type="button"
                  className="rounded-md bg-[#E6EDE4] px-2.5 py-1 font-semibold text-[#2C4C3B]"
                >
                  1
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  2
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  3
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  4
                </button>
                <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                  5
                </button>
                <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                  &gt;
                </button>
              </div>
            </div>
          </div>
          {/* END: Section actions */}
        </div>
        {/* END: Section goals and actions */}

        {/* START: Section rules */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-6">
          {/* Card Header */}
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-serif text-xl font-normal text-[#182B20]">Manage rules</h2>
              <p className="mt-0.5 text-xs text-[#7D8A83]">
                {ruleCount > 1 ? `${ruleCount} rules` : `${ruleCount} rule`}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-1.5 text-xs font-medium text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
              >
                <option value="all">All categories</option>
                <option value="Recipe safety">Recipe safety</option>
                <option value="Nutrition plans">Nutrition plans</option>
                <option value="Diagnosis">Diagnosis</option>
                <option value="Member care">Member care</option>
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by status"
                className="cursor-pointer rounded-full border border-stone-200 bg-white px-4 py-1.5 text-xs font-medium text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
              >
                <option value="all">Filter</option>
                <option value="Published">Published</option>
                <option value="In review">In review</option>
                <option value="Draft">Draft</option>
              </select>

              <button
                type="button"
                className="inline-flex cursor-pointer items-center justify-center rounded-full border border-stone-200 bg-white px-4 py-2 text-xs font-medium text-[#182B20] transition-colors hover:bg-stone-50"
              >
                Import rules
              </button>

              <button
                type="button"
                onClick={handleOpenCreateRule}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#2C4C3B] px-4 py-2 text-xs font-medium text-white shadow-2xs transition-colors hover:bg-[#213A2D]"
              >
                <span>+</span>
                <span>Add rule</span>
              </button>
            </div>
          </div>

          {/* Rules Table */}
          <div className="mt-5 grid grid-cols-1 md:grid-cols-4">
            {rulesData.length > 0 ? (
              rulesData.map((rule: any) => (
                <div key={rule.id} className="rounded-xl border p-4">
                    <div className="flex justify-between items-start gap-3">
                      <h3 className="font-semibold">
                          {rule.code} - {rule.name}
                      </h3>

                      <div className="flex gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => handleOpenUpdateRule(rule)}
                            className="text-xs font-medium text-[#2C4C3B] hover:underline"
                        >
                            Edit
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setSelectedRuleId(rule.id);
                                setModalDeleteTitle("rule");
                                setIsModalDeleteOpen(true);
                            }}
                            className="text-xs font-medium text-red-500 hover:underline"
                        >
                            Delete
                        </button>
                      </div>
                    </div>

                    <p className="text-sm text-gray-500">
                        Goal: {rule.goalName}
                    </p>

                    <p className="text-sm">
                        Priority: {rule.priority}
                    </p>

                    {rule.conditionGroups.map((group: any) => (
                        <div key={group.id} className="mt-3 rounded-lg bg-gray-50 p-3">
                            <p className="font-medium">
                                Group Operator: {group.groupOperator}
                            </p>

                            {group.conditions.map((condition: any) => (
                                <p key={condition.id} className="text-sm">
                                    {condition.factName} {condition.operator}{" "}
                                    {condition.expectedValue}
                                </p>
                            ))}
                        </div>
                    ))}

                    <div className="mt-3">
                        <p className="font-medium">Actions:</p>

                        {rule.actions.map((action: any, index: number) => (
                            <p key={`${action.code}-${index}`} className="text-sm">
                                {action.name}
                            </p>
                        ))}
                    </div>
                </div>
              ))
            ) : (
              <span>No Rules.</span>
            )}
          </div>

          {/* Pagination Footer */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4 text-[11px] text-[#7D8A83]">
            <span>Showing 1 of 24 rules</span>
            <div className="flex items-center gap-1">
              <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                &lt;
              </button>
              <button
                type="button"
                className="rounded-md bg-[#E6EDE4] px-2.5 py-1 font-semibold text-[#2C4C3B]"
              >
                1
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                2
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                3
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                4
              </button>
              <button type="button" className="rounded-md px-2.5 py-1 hover:bg-stone-100">
                5
              </button>
              <button type="button" className="rounded-md px-2 py-1 hover:bg-stone-100">
                &gt;
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* START: Modal fact */}
      {isModalFactOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-normal text-[#182B20]">{factModalLabel.toLowerCase() === "add" ? `Add new fact` : `Edit fact`}</h3>
              <button
                type="button"
                onClick={() => setIsModalFactOpen(false)}
                className="rounded-lg p-1 text-[#6E7A74] hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();

                selectedFactCode !== null ?
                  handleUpdateFact() :
                  handleAddFact()

              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Fact name <span className="text-[#182B20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={factName}
                  onChange={(e) => setFactName(e.target.value)}
                  placeholder="e.g., Flag high sodium meals"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Question <span className="text-[#182B20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={questionText}
                  onChange={(e) => setQuestionText(e.target.value)}
                  placeholder="e.g., Flag high sodium meals"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Description (Optional)
                </label>
                <textarea
                  value={factDescription ?? ""}
                  onChange={(e) => setFactDescription(e.target.value)}
                  placeholder="e.g., Flag high sodium meals"
                  className="w-full h-20 rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Answer Type *
                </label>

                <select
                  required
                  value={factDataType}
                  onChange={(e) => {
                    const value = e.target.value as FactDataType;

                    setFactDataType(value);
                    setFactUnit("");
                    setFactInputOptions([""]);
                  }}
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                >
                  <option value="text">Text</option>
                  <option value="number">Number</option>
                  <option value="select">Select</option>
                  <option value="boolean">Boolean (Yes / No)</option>
                  <option value="date">Date</option>
                </select>
              </div>

              {factDataType === "number" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                    Unit *
                  </label>

                  <input
                    type="text"
                    required
                    value={factUnit}
                    onChange={(e) => setFactUnit(e.target.value)}
                    placeholder="e.g., kg, cm, times/week"
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                  />
                </div>
              )}

              {factDataType === "select" && (
                <div className="space-y-2">
                  <label className="block text-xs font-semibold text-[#182B20]">
                    Answer Options *
                  </label>

                  {factInputOptions.map((option, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        required
                        value={option}
                        onChange={(e) =>
                          handleChangeFactOption(index, e.target.value)
                        }
                        placeholder={`Option ${index + 1}`}
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                      />

                      {factInputOptions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveFactOption(index)}
                          className="text-red-500"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={handleAddFactOption}
                    className="text-xs font-semibold text-[#2C4C3B]"
                  >
                    + Add Option
                  </button>
                </div>
              )}

              {factDataType === "boolean" && (
                <p className="text-xs text-[#5D7366]">
                  Answer options are automatically set to Yes and No.
                </p>
              )}

              {selectedFactCode !== null && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                    Active Status <span className="text-[#182B20]">*</span>
                  </label>
                  <select
                    value={factStatus ?? ""}
                    onChange={(e) => setFactStatus(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="in_active">In Active</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalFactOpen(false)}
                  className="rounded-full border border-stone-200 px-4 py-2 text-xs font-medium text-[#5A6560] hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#2C4C3B] px-5 py-2 text-xs font-medium text-white hover:bg-[#213A2D]"
                > 
                  Save draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* END: Modal fact */}

      {/* START: Modal goal */}
      {isModalGoalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-normal text-[#182B20]">{goalModalLabel.toLowerCase() === "add" ? `Add new goal` : `Edit goal`}</h3>
              <button
                type="button"
                onClick={() => setIsModalGoalOpen(false)}
                className="rounded-lg p-1 text-[#6E7A74] hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();

                selectedGoalCode !== null ?
                  handleUpdateGoal() :
                  handleAddGoal()

              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Goal name <span className="text-[#182B20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={goalName}
                  onChange={(e) => setGoalName(e.target.value)}
                  placeholder="e.g., Flag high sodium meals"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Category <span className="text-[#182B20]">*</span>
                </label>
                <select
                  value={goalCategory}
                  onChange={(e) => setGoalCategory(e.target.value)}
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                >
                  <option value="">Choose category</option>
                  {categoryData.map((item: any) => (
                    <option key={item.id} value={item.id}>{item.name}</option>
                  ))}
                </select>
              </div>

              {selectedGoalCode !== null && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                    Active Status <span className="text-[#182B20]">*</span>
                  </label>
                  <select
                    value={goalStatus ?? ""}
                    onChange={(e) => setGoalStatus(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="in_active">In Active</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalGoalOpen(false)}
                  className="rounded-full border border-stone-200 px-4 py-2 text-xs font-medium text-[#5A6560] hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#2C4C3B] px-5 py-2 text-xs font-medium text-white hover:bg-[#213A2D]"
                >
                  Save draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* END: Modal fact */}

      {/* START: Modal action */}
      {isModalActionOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-normal text-[#182B20]">{actionModalLabel.toLowerCase() === "add" ? `Add new action` : `Edit action`}</h3>
              <button
                type="button"
                onClick={() => setIsModalActionOpen(false)}
                className="rounded-lg p-1 text-[#6E7A74] hover:bg-stone-100"
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();

                selectedActionCode !== null ?
                  handleUpdateAction() :
                  handleAddAction()

              }}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Action name <span className="text-[#182B20]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={actionName}
                  onChange={(e) => setActionName(e.target.value)}
                  placeholder="e.g., Flag high sodium meals"
                  className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                  Description (Optional)
                </label>
                <textarea
                  value={actionDescription ?? ""}
                  onChange={(e) => setActionDescription(e.target.value)}
                  placeholder="e.g., Flag high sodium meals"
                  className="w-full h-20 rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                />
              </div>

              {selectedActionCode !== null && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                    Active Status <span className="text-[#182B20]">*</span>
                  </label>
                  <select
                    value={actionStatus ?? ""}
                    onChange={(e) => setActionStatus(e.target.value)}
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                  >
                    <option value="active">Active</option>
                    <option value="in_active">In Active</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalActionOpen(false)}
                  className="rounded-full border border-stone-200 px-4 py-2 text-xs font-medium text-[#5A6560] hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-[#2C4C3B] px-5 py-2 text-xs font-medium text-white hover:bg-[#213A2D]"
                > 
                  Save draft
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* END: Modal action */}

      {/* START: Modal rules */}
      {isModalRuleOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-2xs">
          <div className="flex flex-col overflow-hidden w-full h-[90vh] max-w-11/12 max-h-[90vh] rounded-2xl border border-stone-200 bg-white p-6 shadow-lg">
            <div className="flex shrink-0 items-center justify-between border-b border-stone-200 pb-4">
              <h3 className="font-serif text-xl font-normal text-[#182B20]">
                {selectedRuleId === null ? "Add New Rule" : "Edit Rule"}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalRuleOpen(false)}
                className="rounded-lg p-1 text-[#6E7A74] hover:bg-stone-100"
              >
                ✕
              </button>
            </div>
            <form
              onSubmit={
                selectedRuleId === null
                  ? handleCreateRule
                  : handleUpdateRule
              }
              className="flex min-h-0 flex-1 flex-col"
            >
              <div className="min-h-0 flex-1 grid grid-cols-1 gap-6 overflow-y-auto py-4 md:grid-cols-2">
                <div className="flex flex-col gap-4">
                  <div className="min-w-0 space-y-2">
                    <div>
                      <h3 className="font-serif text-xl font-normal text-[#182B20]">Rule Information</h3>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5D7366]">Define the identity and purpose of the rule.</p>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                        Rule code <span className="text-[#182B20]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={ruleCode}
                        onChange={(e) => setRuleCode(e.target.value)}
                        placeholder="e.g., RULE001"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                        Rule name <span className="text-[#182B20]">*</span>
                      </label>
                      <input
                        type="text"
                        required
                        value={ruleName}
                        onChange={(e) => setRuleName(e.target.value)}
                        placeholder="e.g., Weight Loss Rule 1"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                        Goal <span className="text-[#182B20]">*</span>
                      </label>
                      <select
                        value={ruleGoal}
                        onChange={(e) => setRuleGoal(e.target.value)}
                        className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                      >
                        <option value="">Choose Goal</option>
                        {goalData
                          .filter((item) => item.isActive === 1)
                          .map((item: any) => (
                            <option key={item.code} value={item.code}>
                              {item.name}
                            </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                        Description <span className="text-[#182B20]">*</span>
                      </label>
                      <textarea
                        value={ruleDescription || ""}
                        onChange={(e) => setRuleDescription(e.target.value)}
                        placeholder="e.g., Rule description"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                        Priority <span className="text-[#182B20]">*</span>
                      </label>
                      <input
                        type="number"
                        required
                        value={rulePriority}
                        onChange={(e) => setRulePriority(Number(e.target.value))}
                        placeholder="e.g., 1"
                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs text-[#182B20] focus:border-[#2C4C3B] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="border border-stone-300" />

                  <div className="min-w-0 space-y-2">
                    <div>
                      <h3 className="font-serif text-xl font-normal text-[#182B20]">Rule Actions</h3>
                      <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5D7366]">Select the recommendation to be provided if the rule conditions are met.</p>
                    </div>

                    <div className="space-y-3 border border-stone-300 py-3 px-4 rounded-2xl">
                      <div>
                        <h3 className="font-serif text-xl text-[#182B20]">
                          Available Actions
                        </h3>

                        <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5D7366]">
                          Select one or more actions for this rule.
                        </p>
                      </div>

                      <div className="space-y-2">
                        {actionData
                          .filter((item) => item.isActive === 1)
                          .map((item: any) => (
                          <label
                            key={item.code}
                            className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition duration-200 ${
                              selectedActions.includes(String(item.code))
                                ? "border-[#2C4C3B] bg-[#F0F5F0]"
                                : "border-stone-200 bg-white hover:border-[#A7BBAA]"
                            }`}
                          >

                            <input
                              type="checkbox"
                              checked={selectedActions.includes(String(item.code))}
                              onChange={() => handleActionChange(String(item.code))}
                              className="h-4 w-4 accent-[#2C4C3B]"
                            />

                            <div className="flex-1">
                              <p className="text-xs font-semibold text-[#182B20]">
                                {item.name}
                              </p>

                              <p className="text-[10px] text-[#5D7366]">
                                {item.description}
                              </p>
                            </div>

                            {selectedActions.includes(String(item.code)) && (
                              <span className="text-xs font-semibold text-[#2C4C3B]">
                                Selected
                              </span>
                            )}

                          </label>
                        ))}
                      </div>

                      <p className="text-xs text-[#5D7366]">
                        {selectedActions.length} action(s) selected
                      </p>
                    </div>
                  </div>
                </div>

                <div className="min-w-0 space-y-2 md:border-l md:border-stone-300 md:px-4">
                  <div>
                    <h3 className="font-serif text-xl font-normal text-[#182B20]">Condition Groups & Conditions</h3>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5D7366]">Create a group of conditions and specify the facts that must be met.</p>
                  </div>
                  
                  <div className="rounded-xl border border-[#DCE9DF] bg-[#F0F5F0] p-3">
                    <label className="mb-2 block text-xs font-semibold text-[#182B20]">
                      Rule Group Operator
                    </label>

                    <div className="flex gap-2">
                      {(["AND", "OR"] as const).map((operator) => (
                        <button
                          key={operator}
                          type="button"
                          onClick={() => setRuleOperator(operator)}
                          className={`w-full rounded-xl border py-2.5 text-sm font-bold transition ${
                            ruleOperator === operator
                              ? "border-[#2C4C3B] bg-[#2C4C3B] text-white"
                              : "border-stone-300 bg-white text-[#5D7366] hover:border-[#2C4C3B]"
                          }`}
                        >
                          {operator}
                        </button>
                      ))}
                    </div>

                    <p className="mt-2 text-[10px] italic text-[#5D7366]">
                      Determines how multiple condition groups are connected.
                    </p>
                  </div>
                  
                  {conditionGroups.map((conditionGroup, groupIndex) => (
                    <React.Fragment key={conditionGroup.id}>
                      {groupIndex > 0 && (
                        <div className="flex justify-center items-center py-2">
                          <span className="rounded-full border border-[#DCE9DF] bg-[#F0F5F0] px-8 py-2 font-serif text-base font-bold text-[#2C4C3B]">
                            {ruleOperator}
                          </span>
                        </div>
                      )}

                      <div className="flex flex-col gap-4 border border-stone-200 rounded-2xl py-3 px-4">
                        <div className="flex justify-between items-center">
                          <h3 className="font-serif text-xl font-normal text-[#182B20]">
                            Condition Group {groupIndex + 1}
                          </h3>

                          {conditionGroups.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                removeConditionGroupHTML(conditionGroup.id)
                              }
                              className="rounded-lg p-1 text-[#6E7A74] hover:bg-stone-100"
                            >
                              ✕
                            </button>
                          )}
                        </div>

                        {/* GROUP OPERATOR */}
                        <div>
                          <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                            Group operator
                          </label>

                          <div className="flex gap-2">
                            {(["AND", "OR"] as const).map((operator) => (
                              <button
                                key={operator}
                                type="button"
                                onClick={() =>
                                  updateGroupOperator(conditionGroup.id, operator)
                                }
                                className={`w-full rounded-2xl border py-2 text-sm font-semibold transition ${
                                  conditionGroup.groupOperator === operator
                                    ? "bg-[#2C4C3B] text-white border-[#2C4C3B]"
                                    : "bg-transparent text-[#5D7366] border-stone-300"
                                }`}
                              >
                                {operator}
                              </button>
                            ))}
                          </div>
                        </div>

                        {conditionGroup.conditions.map((condition, conditionIndex) => {
                          const selectedFact = getSelectedFact(condition.factId);
                          return (
                            <>
                              <React.Fragment key={condition.id}>
                                <div className="border border-stone-200 space-y-3 py-3 px-3 rounded-2xl">
                                  <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#5D7366]">
                                    Condition {conditionIndex + 1}
                                  </p>
                                  <div>
                                    <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                                      Fact
                                    </label>
    
                                    <select
                                      value={condition.factId}
                                      onChange={(e) =>
                                        handleConditionFactChange(
                                          conditionGroup.id,
                                          condition.id,
                                          e.target.value
                                        )
                                      }
                                      className="w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs"
                                    >
                                      <option value="">Choose fact</option>
                                      {factData
                                        .filter((item) => item.isActive === 1)
                                        .map((item) => (
                                          <option key={item.code} value={item.code}>
                                            {item.name}
                                          </option>
                                      ))}
                                    </select>
                                  </div>
    
                                  <div className="flex flex-col gap-4 md:flex-row">
                                    <div className="w-full">
                                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                                        Comparison Operator
                                      </label>

                                      <select
                                        required
                                        disabled={!selectedFact}
                                        value={condition.operator}
                                        onChange={(e) =>
                                          updateConditionHTML(
                                            conditionGroup.id,
                                            condition.id,
                                            "operator",
                                            e.target.value
                                          )
                                        }
                                        className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs disabled:bg-stone-100"
                                      >
                                        <option value="">Choose operator</option>

                                        {getAllowedOperators(selectedFact?.dataType).map(
                                          (operator) => (
                                            <option key={operator} value={operator}>
                                              {operator}
                                            </option>
                                          )
                                        )}
                                      </select>
                                    </div>
    
                                    <div className="w-full">
                                      <label className="mb-1 block text-xs font-semibold text-[#182B20]">
                                        Expected Value
                                        {selectedFact?.unit
                                          ? ` (${selectedFact.unit})`
                                          : ""}
                                      </label>
    
                                      {(() => {
                                        const selectedFact = getSelectedFact(
                                          condition.factId
                                        );
    
                                        if (!selectedFact) {
                                          return (
                                            <input
                                              type="text"
                                              disabled
                                              placeholder="Choose a Fact first"
                                              className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                                            />
                                          );
                                        }
    
                                        const handleValueChange = (value: string) => {
                                          updateConditionHTML(
                                            conditionGroup.id,
                                            condition.id,
                                            "expectedValue",
                                            value
                                          );
                                        };
    
                                        switch (selectedFact.dataType) {
    
                                          case "number":
                                            return (
                                              <input
                                                type="number"
                                                step="any"
                                                required
                                                value={condition.expectedValue}
                                                onChange={(e) =>
                                                  handleValueChange(e.target.value)
                                                }
                                                placeholder="Enter a number"
                                                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                                              />
                                            );
    
                                          case "select":
                                            return (
                                              <select
                                                required
                                                value={condition.expectedValue}
                                                disabled={!selectedFact.inputOptions?.length}
                                                onChange={(e) =>
                                                  handleValueChange(e.target.value)
                                                }
                                                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                                              >
                                                <option value="">
                                                  Choose expected value
                                                </option>
    
                                                {selectedFact.inputOptions?.map(
                                                  (option) => (
                                                    <option
                                                      key={option}
                                                      value={option}
                                                    >
                                                      {option}
                                                    </option>
                                                  )
                                                )}
                                              </select>
                                            );
    
                                          case "boolean":
                                            return (
                                              <select
                                                required
                                                value={condition.expectedValue}
                                                onChange={(e) =>
                                                  handleValueChange(e.target.value)
                                                }
                                                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                                              >
                                                <option value="">
                                                  Choose expected value
                                                </option>
    
                                                <option value="true">
                                                  Yes
                                                </option>
    
                                                <option value="false">
                                                  No
                                                </option>
                                              </select>
                                            );
    
                                          case "date":
                                            return (
                                              <input
                                                type="date"
                                                required
                                                value={condition.expectedValue}
                                                onChange={(e) =>
                                                  handleValueChange(e.target.value)
                                                }
                                                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                                              />
                                            );
    
                                          default:
                                            return (
                                              <input
                                                type="text"
                                                required
                                                value={condition.expectedValue}
                                                onChange={(e) =>
                                                  handleValueChange(e.target.value)
                                                }
                                                placeholder="Enter expected value"
                                                className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                                              />
                                            );
                                        }
                                      })()}
                                    </div>
                                  </div>
    
                                  {conditionGroup.conditions.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        removeConditionHTML(
                                          conditionGroup.id,
                                          condition.id
                                        )
                                      }
                                      className="text-xs font-semibold text-red-500"
                                    >
                                      Remove Condition ✕
                                    </button>
                                  )}
    
                                </div>
    
                                {conditionIndex < conditionGroup.conditions.length - 1 && (
                                  <div className="flex justify-center items-center py-1">
                                    <span className="rounded-full border border-[#DCE9DF] bg-[#F0F5F0] px-6 py-1.5 font-serif text-sm font-bold text-[#2C4C3B]">
                                      {conditionGroup.groupOperator}
                                    </span>
                                  </div>
                                )}
                              </React.Fragment>
                            </>
                          )
                        })}

                        <button
                          type="button"
                          onClick={() => appendConditionHTML(conditionGroup.id)}
                          className="w-full rounded-full bg-[#2C4C3B] px-5 py-2 text-xs font-medium text-white hover:bg-[#213A2D]"
                        >
                          + Add Condition
                        </button>
                      </div>
                    </React.Fragment>
                  ))}

                  <button
                    type="button"
                    onClick={appendConditionGroupHTML}
                    className="w-full rounded-full border border-dashed border-[#2C4C3B] px-5 py-2 text-xs font-medium text-[#2C4C3B] hover:bg-stone-50"
                  >
                    + Add Condition Group
                  </button>
                </div>
              </div>

              <div className="flex shrink-0 justify-between items-center gap-3 border-t border-stone-200 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    resetRuleForm();
                    setIsModalRuleOpen(false);
                  }}
                  disabled={isLoading}
                  className="rounded-full border border-stone-200 px-5 py-2.5 text-xs font-medium text-[#5A6560] hover:bg-stone-50 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="rounded-full bg-[#2C4C3B] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#213A2D] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {
                    isLoading
                      ? "Saving Rule..."
                      : selectedRuleId === null
                        ? "Create Rule"
                        : "Update Rule"
                    }
                </button>

              </div>
            </form>
          </div>
        </div>
      )}
      {/* END: Modal rules */}

      {/* START: Delete Confirmation Modal */}
      {isModalDeleteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-2xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-lg">
            <div className="flex items-center justify-between">
              <h3 className="font-serif text-xl font-normal text-[#182B20]">Delete Confirmation</h3>
              <button
                type="button"
                onClick={() => {
                  setIsModalDeleteOpen(false);
                  clearFact();
                }}
                className="rounded-lg p-1 text-[#6E7A74] hover:bg-stone-100 cursor-pointer"
              >
                ✕
              </button>
            </div>
            <div className="flex flex-col justify-center items-center py-4">
              <h3 className="text-2xl font-bold">Are You Sure?</h3>
              <p>Deleted {modalDeleteTitle} cannot be retieve.</p>
              <div className="flex gap-2 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalDeleteOpen(false);
                    clearFact();
                  }}
                  className="rounded-full border border-stone-200 px-4 py-2 text-sm font-medium text-[#5A6560] hover:bg-stone-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="rounded-full bg-[#2C4C3B] px-5 py-2 text-sm font-medium text-white hover:bg-[#213A2D] cursor-pointer"
                  onClick={() => {
                    if (
                        modalDeleteTitle === "fact" &&
                        selectedFactCode !== null
                    ) {
                        handleDeleteFact();

                    } else if (
                        modalDeleteTitle === "goal" &&
                        selectedGoalCode !== null
                    ) {
                        handleDeleteGoal();

                    } else if (
                        modalDeleteTitle === "action" &&
                        selectedActionCode !== null
                    ) {
                        handleDeleteAction();

                    } else if (
                        modalDeleteTitle === "rule" &&
                        selectedRuleId !== null
                    ) {
                        handleDeleteRule(selectedRuleId);
                    }
                  }}
                >
                  Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* END: Delete Confirmation Modal */}
    </AdminLayout>
  );
};

export default RulesAndFactsPage;