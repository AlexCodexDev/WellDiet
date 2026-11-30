import React, { useMemo, useState } from "react";
import PageLayout from "../../../components/layouts/user/PageLayout";
import Container from "../../../components/layouts/user/container";

type DiagnosisQuestion = {
    factDefinitionId: number;
    factCode: string;
    factName: string;
    questionText: string;
    dataType: string;
    unit: string | null;
    inputOptions: string[] | null;
    affectedGoals?: { code: string; name: string }[];
    affectedRules?: string[];
};

type DiagnosisAction = {
    actionId: number;
    code: string;
    name: string;
    description: string | null;
    sortOrder: number;
};

type DiagnosisResult = {
    resultId: number;
    status: "confirmed" | "not_confirmed" | "inconclusive";
    explanation: string;
    goal: {
        id: number;
        code: string;
        name: string;
    };
    dietCategory: {
        id: number;
        code: string;
        name: string;
    };
    matchedRule: {
        id: number;
        code: string;
        name: string;
    } | null;
    actions: DiagnosisAction[];
};

type DiagnosisResponse = {
    assessmentId: number;
    status: "needs_input" | "completed" | "no_match";
    question?: DiagnosisQuestion;
    results?: DiagnosisResult[];
    message?: string;
};

type Step = "profile" | "question" | "results";

const API_URL = String(import.meta.env.VITE_API_URL ?? "").replace(/\/$/, "");

const isNumericType = (dataType: string) =>
    ["number", "numeric", "integer", "int", "decimal", "float", "double"].includes(
        dataType.toLowerCase()
    );

export default function DietPlanSelectionPage() {
  const [gender, setGender] = useState<"male" | "female">("male");
  const [age, setAge] = useState("21");
  const [heightCm, setHeightCm] = useState("170");
  const [currentWeightKg, setCurrentWeightKg] = useState("60");
  const [targetWeightKg, setTargetWeightKg] = useState("70");

  const [assessmentId, setAssessmentId] = useState<number | null>(null);
  const [question, setQuestion] = useState<DiagnosisQuestion | null>(null);
  const [answer, setAnswer] = useState("");
  const [results, setResults] = useState<DiagnosisResult[]>([]);
  const [overallMessage, setOverallMessage] = useState("");

  const [step, setStep] = useState<Step>("profile");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const applyDiagnosisResponse = (data: DiagnosisResponse) => {
      setAssessmentId(data.assessmentId);
      setOverallMessage(data.message ?? "");

      if (data.status === "needs_input" && data.question) {
          setQuestion(data.question);
          setAnswer("");
          setStep("question");
          return;
      }

      setQuestion(null);
      setResults(data.results ?? []);
      setStep("results");
  };

  const handleStartDiagnosis = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setErrorMessage("");

      const profile = {
          age: Number(age),
          gender,
          heightCm: Number(heightCm),
          currentWeightKg: Number(currentWeightKg),
          targetWeightKg: Number(targetWeightKg)
      };

      if (
          !Number.isInteger(profile.age) || profile.age < 1 || profile.age > 120 ||
          !Number.isFinite(profile.heightCm) || profile.heightCm <= 0 ||
          !Number.isFinite(profile.currentWeightKg) || profile.currentWeightKg <= 0 ||
          !Number.isFinite(profile.targetWeightKg) || profile.targetWeightKg <= 0
      ) {
          setErrorMessage("Please enter valid age, height, current weight, and target weight.");
          return;
      }

      setIsLoading(true);
      try {
          const response = await fetch(`${API_URL}/diagnosis/start`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify(profile)
          });

          const payload = await response.json();
          if (!response.ok) {
              throw new Error(payload.message || "Failed to start diagnosis.");
          }

          applyDiagnosisResponse(payload.data);
      } catch (error) {
          setErrorMessage(
              error instanceof Error ? error.message : "Something went wrong."
          );
      } finally {
          setIsLoading(false);
      }
  };

  const handleSubmitAnswer = async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (assessmentId === null || !question) return;

      setErrorMessage("");
      setIsLoading(true);
      try {
          const response = await fetch(
              `${API_URL}/diagnosis/${assessmentId}/answer`,
              {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  credentials: "include",
                  body: JSON.stringify({
                      factCode: question.factCode,
                      answerValue: answer
                  })
              }
          );

          const payload = await response.json();
          if (!response.ok) {
              throw new Error(payload.message || "Failed to submit answer.");
          }

          applyDiagnosisResponse(payload.data);
      } catch (error) {
          setErrorMessage(
              error instanceof Error ? error.message : "Something went wrong."
          );
      } finally {
          setIsLoading(false);
      }
  };

  const resetDiagnosis = () => {
      setAssessmentId(null);
      setQuestion(null);
      setAnswer("");
      setResults([]);
      setOverallMessage("");
      setErrorMessage("");
      setStep("profile");
  };

  const inputOptions = useMemo(
      () => Array.isArray(question?.inputOptions) ? question.inputOptions : [],
      [question]
  );
  const isNumeric = question ? isNumericType(question.dataType) : false;
  const isBoolean = question?.dataType?.toLowerCase() === "boolean";
  const confirmedResults = results.filter((item) => item.status === "confirmed");

  return (
    <PageLayout>
      <section className="bg-[#FAF9F6] py-12 sm:py-16 lg:py-20">
        <Container>
          {step === "profile" && (
            <form onSubmit={handleStartDiagnosis} className="mx-auto w-full max-w-2xl space-y-6">
              <div className="text-center">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#6F8978]">
                      Personalized Nutrition Assessment
                  </p>
                  <h1 className="mt-3 text-3xl font-semibold tracking-tight">
                      Let's understand your body goals
                  </h1>
                  <p className="mt-2 text-sm text-[#7D8A83]">
                      Answer a few questions so WellDiet can determine the most suitable recommendation.
                  </p>
              </div>

              <section className="rounded-3xl border border-[#D8E4DA] bg-white p-6 shadow-sm md:p-8">
                <h2 className="font-serif text-xl">Personal Information</h2>
                <p className="mt-1 text-xs text-[#7D8A83]">
                    Your information will be used as the initial facts for the expert system.
                </p>

                <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="space-y-1 text-xs font-medium">
                      Gender
                      <select value={gender} onChange={(e) => setGender(e.target.value as "male" | "female")}
                          className="w-full rounded-full border border-[#D8E4DA] bg-white px-4 py-3 text-sm outline-none focus:border-[#2C4C3B]">
                          <option value="male">Male</option>
                          <option value="female">Female</option>
                      </select>
                  </label>

                  <label className="space-y-1 text-xs font-medium">
                      Age
                      <div className="flex items-center rounded-full border border-[#D8E4DA] bg-white px-4">
                          <input required min="1" max="120" step="1" type="number" value={age}
                              onChange={(e) => setAge(e.target.value)}
                              className="w-full bg-transparent py-3 text-sm outline-none" />
                          <span className="text-xs text-[#7D8A83]">years</span>
                      </div>
                  </label>

                  <label className="space-y-1 text-xs font-medium">
                      Height
                      <div className="flex items-center rounded-full border border-[#D8E4DA] bg-white px-4">
                          <input required min="1" step="any" type="number" value={heightCm}
                              onChange={(e) => setHeightCm(e.target.value)}
                              className="w-full bg-transparent py-3 text-sm outline-none" />
                          <span className="text-xs text-[#7D8A83]">cm</span>
                      </div>
                  </label>

                  <label className="space-y-1 text-xs font-medium">
                      Current Weight
                      <div className="flex items-center rounded-full border border-[#D8E4DA] bg-white px-4">
                          <input required min="1" step="any" type="number" value={currentWeightKg}
                              onChange={(e) => setCurrentWeightKg(e.target.value)}
                              className="w-full bg-transparent py-3 text-sm outline-none" />
                          <span className="text-xs text-[#7D8A83]">kg</span>
                      </div>
                  </label>

                  <label className="space-y-1 text-xs font-medium sm:col-span-2">
                      Target Weight
                      <div className="flex items-center rounded-full border border-[#D8E4DA] bg-white px-4">
                          <input required min="1" step="any" type="number" value={targetWeightKg}
                              onChange={(e) => setTargetWeightKg(e.target.value)}
                              className="w-full bg-transparent py-3 text-sm outline-none" />
                          <span className="text-xs text-[#7D8A83]">kg</span>
                      </div>
                      <span className="block text-[11px] font-normal text-[#8A948E]">
                          This is information for assessment, not a diet-plan selection.
                      </span>
                  </label>
                </div>

                {errorMessage && (
                    <p className="mt-5 rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>
                )}

                <div className="mt-7 flex justify-end">
                  <button disabled={isLoading} type="submit"
                      className="rounded-full bg-[#2C4C3B] px-8 py-3 text-sm font-medium text-white hover:bg-[#213A2D] disabled:opacity-50">
                      {isLoading ? "Preparing diagnosis..." : "Start Assessment →"}
                  </button>
                </div>
              </section>
            </form>
          )}

          {step === "question" && question && (
              <form onSubmit={handleSubmitAnswer}
                  className="mx-auto w-full max-w-xl rounded-3xl border border-[#D8E4DA] bg-white p-7 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-widest text-[#6F8978]">
                      Adaptive Diet Assessment
                  </p>
                  <h1 className="mt-3 text-2xl font-semibold">We need a little more information</h1>
                  <p className="mt-2 text-sm text-[#7D8A83]">
                      This question is selected by the expert system based on the rules that are still possible.
                  </p>

                  {question.affectedGoals && question.affectedGoals.length > 0 && (
                      <p className="mt-4 text-xs text-[#7D8A83]">
                          This answer helps evaluate: {question.affectedGoals.map((goal) => goal.name).join(", ")}.
                      </p>
                  )}

                  <div className="mt-8">
                      <label className="mb-2 block text-sm font-semibold">{question.questionText}</label>

                      {inputOptions.length > 0 ? (
                          <select required value={answer} onChange={(e) => setAnswer(e.target.value)}
                              className="w-full rounded-xl border border-[#D8E4DA] bg-white px-4 py-3 text-sm outline-none focus:border-[#2C4C3B]">
                              <option value="">Choose an answer</option>
                              {inputOptions.map((option) => (
                                  <option key={option} value={option}>{option}</option>
                              ))}
                          </select>
                      ) : isBoolean ? (
                          <select required value={answer} onChange={(e) => setAnswer(e.target.value)}
                              className="w-full rounded-xl border border-[#D8E4DA] bg-white px-4 py-3 text-sm outline-none focus:border-[#2C4C3B]">
                              <option value="">Choose an answer</option>
                              <option value="true">Yes</option>
                              <option value="false">No</option>
                          </select>
                      ) : (
                          <div className="flex items-center rounded-xl border border-[#D8E4DA] px-4">
                              <input required type={isNumeric ? "number" : "text"}
                                  step={isNumeric ? "any" : undefined}
                                  value={answer} onChange={(e) => setAnswer(e.target.value)}
                                  className="w-full py-3 text-sm outline-none" placeholder="Your answer" />
                              {question.unit && <span className="text-xs text-[#7D8A83]">{question.unit}</span>}
                          </div>
                      )}
                  </div>

                  {errorMessage && (
                      <p className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{errorMessage}</p>
                  )}

                  <div className="mt-8 flex items-center justify-between">
                      <span className="text-xs text-[#7D8A83]">Fact: {question.factCode}</span>
                      <button disabled={isLoading || !answer.trim()} type="submit"
                          className="rounded-full bg-[#2C4C3B] px-7 py-3 text-sm font-medium text-white disabled:opacity-50">
                          {isLoading ? "Evaluating..." : "Submit Answer →"}
                      </button>
                  </div>
              </form>
          )}

          {step === "results" && (
            <section className="mx-auto w-full max-w-2xl rounded-3xl border border-[#D8E4DA] bg-white p-7 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#6F8978]">
                  WellDiet Expert System
              </p>
              <h1 className="mt-3 text-2xl font-semibold">
                  {confirmedResults.length > 0 ? "Your Diagnosis Results" : "No Goal Was Confirmed"}
              </h1>
              <p className="mt-2 text-sm text-[#65736B]">{overallMessage}</p>

              {confirmedResults.length > 0 && (
                <p className="mt-4 rounded-xl bg-[#F0F5F0] p-3 text-sm text-[#2C4C3B]">
                    {confirmedResults.length} Goal berhasil dibuktikan oleh sistem.
                </p>
              )}

              <div className="mt-6 space-y-4">
                  {results.map((item) => (
                    <article key={item.resultId} className="rounded-2xl border border-[#E1E8E2] p-5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6F8978]">
                                  {item.dietCategory.name}
                              </p>
                              <h2 className="mt-1 text-lg font-semibold">{item.goal.name}</h2>
                          </div>
                          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              item.status === "confirmed"
                                  ? "bg-green-100 text-green-800"
                                  : item.status === "not_confirmed"
                                      ? "bg-stone-100 text-stone-600"
                                      : "bg-amber-100 text-amber-800"
                          }`}>
                              {item.status.replaceAll("_", " ")}
                          </span>
                      </div>

                      <p className="mt-3 text-sm text-[#65736B]">{item.explanation}</p>

                      {item.matchedRule && (
                          <div className="mt-4 rounded-xl bg-[#F0F5F0] p-3">
                              <p className="text-xs text-[#65736B]">Matched Rule</p>
                              <p className="mt-1 text-sm font-semibold">
                                  {item.matchedRule.code} — {item.matchedRule.name}
                              </p>
                          </div>
                      )}

                      {item.actions.length > 0 && (
                        <div className="mt-4">
                            <h3 className="text-sm font-semibold">Recommendations</h3>
                            <div className="mt-2 space-y-2">
                                {item.actions.map((action) => (
                                    <div key={`${item.resultId}-${action.actionId}`} className="rounded-xl border border-[#E8EEE9] p-3">
                                        <p className="text-sm font-medium">{action.name}</p>
                                        {action.description && (
                                            <p className="mt-1 text-xs text-[#65736B]">{action.description}</p>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                      )}
                    </article>
                  ))}
              </div>

              <button type="button" onClick={resetDiagnosis}
                  className="mt-7 rounded-full bg-[#2C4C3B] px-7 py-3 text-sm font-medium text-white">
                  Start New Assessment
              </button>
            </section>
          )}
        </Container>
      </section>
    </PageLayout>
  );
}