"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeftRight,
  CreditCard,
  PiggyBank,
  Play,
  Plus,
  RefreshCw,
  Trash2,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/shared/empty-state";
import { StatCard } from "@/components/shared/stat-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  formatCurrency,
  parseMoneyToCents,
  parseSignedMoneyToCents,
  percentageOf,
  sumCents,
} from "@/lib/money";
import { cn } from "@/lib/utils";
import {
  archiveFinanceAccount,
  createDebtAction,
  createFinanceAccount,
  createRecurringTransactionAction,
  createSavingsGoalAction,
  createTransferAction,
  deleteBudgetAction,
  deleteTransactionAction,
  postRecurringTransactionNow,
  recordTransactionAction,
  toggleRecurringTransactionAction,
  upsertBudgetAction,
} from "@/modules/finance/actions";
import type { FinanceWorkspaceData } from "@/modules/finance/queries";
import { CategorySpendingList, WeeklyCashflowChart } from "./finance-charts";

export function FinanceWorkspace({
  data,
  currency,
  locale,
  todayDate,
  initialOpenCreate = false,
}: {
  data: FinanceWorkspaceData;
  currency: string;
  locale: string;
  todayDate: string;
  initialOpenCreate?: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const [txOpen, setTxOpen] = React.useState(initialOpenCreate);
  const [transferOpen, setTransferOpen] = React.useState(false);
  const [walletOpen, setWalletOpen] = React.useState(false);
  const [budgetOpen, setBudgetOpen] = React.useState(false);
  const [recurringOpen, setRecurringOpen] = React.useState(false);
  const [savingsOpen, setSavingsOpen] = React.useState(false);
  const [debtOpen, setDebtOpen] = React.useState(false);

  const accountMap = React.useMemo(
    () => new Map(data.accounts.map((a) => [a.id, a])),
    [data.accounts],
  );
  const categoryMap = React.useMemo(
    () => new Map(data.categories.map((c) => [c.id, c])),
    [data.categories],
  );

  const netWorthCents = sumCents(
    data.accounts.map((a) => parseSignedMoneyToCents(a.current_balance)),
  );
  const totalDebtCents = sumCents(
    data.debts
      .filter((d) => d.status === "active")
      .map((d) => parseMoneyToCents(d.remaining_amount)),
  );

  // Transaction state
  const [txAccountId, setTxAccountId] = React.useState(data.accounts[0]?.id ?? "");
  const [txType, setTxType] = React.useState<"expense" | "income">("expense");
  const [txAmount, setTxAmount] = React.useState("");
  const [txDate, setTxDate] = React.useState(todayDate);
  const [txCategoryId, setTxCategoryId] = React.useState<string>("none");
  const [txMerchant, setTxMerchant] = React.useState("");
  const [txNotes, setTxNotes] = React.useState("");
  const [txSavingsGoalId, setTxSavingsGoalId] = React.useState<string>("none");
  const [txDebtId, setTxDebtId] = React.useState<string>("none");

  // Transfer state
  const [fromAcc, setFromAcc] = React.useState(data.accounts[0]?.id ?? "");
  const [toAcc, setToAcc] = React.useState(data.accounts[1]?.id ?? "");
  const [transferAmount, setTransferAmount] = React.useState("");
  const [transferNotes, setTransferNotes] = React.useState("");

  // Wallet state
  const [walletName, setWalletName] = React.useState("");
  const [walletType, setWalletType] = React.useState<
    "checking" | "savings" | "cash" | "credit_card" | "investment" | "other"
  >("checking");
  const [walletBalance, setWalletBalance] = React.useState("0.00");

  // Budget state
  const expenseCategories = data.categories.filter((c) => c.type === "expense");
  const [budgetCatId, setBudgetCatId] = React.useState(expenseCategories[0]?.id ?? "");
  const [budgetLimit, setBudgetLimit] = React.useState("");
  const [budgetThreshold, setBudgetThreshold] = React.useState("80");

  // Recurring state
  const [recAccountId, setRecAccountId] = React.useState(data.accounts[0]?.id ?? "");
  const [recType, setRecType] = React.useState<"expense" | "income">("expense");
  const [recCategoryId, setRecCategoryId] = React.useState("none");
  const [recTitle, setRecTitle] = React.useState("");
  const [recAmount, setRecAmount] = React.useState("");
  const [recFreq, setRecFreq] = React.useState<
    "weekly" | "biweekly" | "monthly" | "quarterly" | "yearly"
  >("monthly");
  const [recNextDate, setRecNextDate] = React.useState(todayDate);

  // Savings state
  const [savName, setSavName] = React.useState("");
  const [savTarget, setSavTarget] = React.useState("");
  const [savCurrent, setSavCurrent] = React.useState("0.00");
  const [savGoalId, setSavGoalId] = React.useState("none");

  // Debt state
  const [debtName, setDebtName] = React.useState("");
  const [debtLender, setDebtLender] = React.useState("");
  const [debtPrincipal, setDebtPrincipal] = React.useState("");
  const [debtRemaining, setDebtRemaining] = React.useState("");
  const [debtApr, setDebtApr] = React.useState("0.00");

  function handleRecordTransaction() {
    startTransition(async () => {
      const res = await recordTransactionAction({
        accountId: txAccountId,
        type: txType,
        amount: txAmount,
        occurredOn: txDate,
        categoryId: txCategoryId === "none" ? null : txCategoryId,
        merchant: txMerchant,
        notes: txNotes,
        savingsGoalId: txSavingsGoalId === "none" ? null : txSavingsGoalId,
        debtId: txDebtId === "none" ? null : txDebtId,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setTxAmount("");
      setTxMerchant("");
      setTxNotes("");
      setTxOpen(false);
      toast.success("Transaction logged atomically");
      router.refresh();
    });
  }

  function handleTransfer() {
    startTransition(async () => {
      const res = await createTransferAction({
        fromAccountId: fromAcc,
        toAccountId: toAcc,
        amount: transferAmount,
        occurredOn: todayDate,
        notes: transferNotes,
      });
      if (!res.ok) {
        toast.error(res.error.message);
        return;
      }
      setTransferAmount("");
      setTransferNotes("");
      setTransferOpen(false);
      toast.success("Transfer completed");
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-ink">Personal Finance</h2>
          <p className="text-sm text-ink-secondary">
            Fixed-precision ledger, atomic wallet transfers, monthly budget alerts, savings, and
            debt tracking.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            type="month"
            value={data.monthDate.slice(0, 7)}
            onChange={(e) => {
              if (e.target.value) router.push(`/finance?month=${e.target.value}`);
            }}
            aria-label="Select month"
            className="h-9 w-36 font-mono text-xs"
          />
          <Button
            variant="secondary"
            size="sm"
            disabled={data.accounts.length < 2}
            onClick={() => setTransferOpen(true)}
          >
            <ArrowLeftRight className="h-4 w-4" />
            <span>Transfer</span>
          </Button>
          <Button size="sm" onClick={() => setTxOpen(true)} disabled={data.accounts.length === 0}>
            <Plus className="h-4 w-4" />
            <span>Log Transaction</span>
          </Button>
        </div>
      </div>

      {/* Top KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Net Wallet Balance"
          value={formatCurrency(netWorthCents, currency, locale)}
          sublabel={`${data.accounts.length} active wallet${data.accounts.length === 1 ? "" : "s"}`}
          tone={netWorthCents >= 0 ? "positive" : "danger"}
          icon={Wallet}
        />
        <StatCard
          label="Monthly Income"
          value={formatCurrency(data.summary.incomeCents, currency, locale)}
          sublabel={`Month ${data.monthDate.slice(0, 7)}`}
          tone="positive"
        />
        <StatCard
          label="Monthly Spending"
          value={formatCurrency(data.summary.expenseCents, currency, locale)}
          sublabel={`Savings rate ${data.summary.savingsRatePct}%`}
          tone={data.summary.netCents >= 0 ? "neutral" : "warning"}
        />
        <StatCard
          label="Active Debt Balance"
          value={formatCurrency(totalDebtCents, currency, locale)}
          sublabel={`${data.debts.filter((d) => d.status === "active").length} active debt account(s)`}
          tone={totalDebtCents > 0 ? "warning" : "positive"}
          icon={CreditCard}
        />
      </div>

      {data.accounts.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Add your first wallet to start tracking"
          description="Create a checking, savings, or cash wallet before logging income, expenses, or budgets."
          action={
            <Button onClick={() => setWalletOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create First Wallet</span>
            </Button>
          }
        />
      ) : (
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="w-full justify-start overflow-x-auto">
            <TabsTrigger value="overview">Overview & Ledger</TabsTrigger>
            <TabsTrigger value="wallets">Wallets ({data.accounts.length})</TabsTrigger>
            <TabsTrigger value="budgets">Budgets ({data.budgets.length})</TabsTrigger>
            <TabsTrigger value="recurring">Recurring ({data.recurring.length})</TabsTrigger>
            <TabsTrigger value="savings">
              Savings & Debts ({data.savingsGoals.length + data.debts.length})
            </TabsTrigger>
          </TabsList>

          {/* Overview & Ledger */}
          <TabsContent value="overview" className="space-y-5">
            <div className="grid gap-4 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader>
                  <CardTitle>Weekly Cashflow ({data.monthDate.slice(0, 7)})</CardTitle>
                  <CardDescription>
                    Income vs. spending excluding internal transfers.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <WeeklyCashflowChart
                    data={data.weeklyCashflow}
                    currency={currency}
                    locale={locale}
                  />
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader>
                  <CardTitle>Spending Breakdown</CardTitle>
                  <CardDescription>Top expense categories this month.</CardDescription>
                </CardHeader>
                <CardContent>
                  <CategorySpendingList
                    items={data.categorySpending}
                    currency={currency}
                    locale={locale}
                  />
                </CardContent>
              </Card>
            </div>

            {/* Ledger Table */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Recent Transactions</CardTitle>
                  <CardDescription>Immutable atomic ledger with exact balances.</CardDescription>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setTxOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Entry</span>
                </Button>
              </CardHeader>
              <CardContent className="p-0 overflow-x-auto">
                {data.transactions.length === 0 ? (
                  <p className="py-10 text-center text-xs text-ink-muted">
                    No transactions recorded yet.
                  </p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-y border-border-hairline bg-subtle/50 text-xs font-medium text-ink-secondary">
                      <tr>
                        <th className="px-4 py-2.5">Date</th>
                        <th className="px-4 py-2.5">Merchant / Title</th>
                        <th className="px-4 py-2.5">Category</th>
                        <th className="px-4 py-2.5">Wallet</th>
                        <th className="px-4 py-2.5 text-right">Amount</th>
                        <th className="px-4 py-2.5 w-10" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border-hairline">
                      {data.transactions.slice(0, 40).map((tx) => {
                        const cents = parseMoneyToCents(tx.amount);
                        const isPositive =
                          tx.type === "income" ||
                          (tx.type === "transfer" && tx.transfer_direction === "in");
                        return (
                          <tr key={tx.id} className="hover:bg-subtle/40 transition-colors">
                            <td className="px-4 py-2.5 font-mono text-xs text-ink-secondary tabular-nums">
                              {tx.occurred_on}
                            </td>
                            <td className="px-4 py-2.5">
                              <p className="font-medium text-ink">
                                {tx.merchant || (tx.type === "transfer" ? "Wallet Transfer" : tx.type)}
                              </p>
                              {tx.notes && (
                                <p className="text-xs text-ink-muted truncate max-w-[240px]">
                                  {tx.notes}
                                </p>
                              )}
                            </td>
                            <td className="px-4 py-2.5">
                              {tx.type === "transfer" ? (
                                <Badge variant="brand">
                                  Transfer {tx.transfer_direction === "in" ? "In" : "Out"}
                                </Badge>
                              ) : (
                                <Badge variant="default">
                                  {tx.category_id
                                    ? categoryMap.get(tx.category_id)?.name ?? "Category"
                                    : "Uncategorized"}
                                </Badge>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-ink-secondary">
                              {accountMap.get(tx.account_id)?.name ?? "Wallet"}
                            </td>
                            <td
                              className={cn(
                                "px-4 py-2.5 text-right font-mono font-medium tabular-nums",
                                tx.type === "transfer"
                                  ? "text-ink-secondary"
                                  : isPositive
                                    ? "text-positive"
                                    : "text-ink",
                              )}
                            >
                              {isPositive ? "+" : "-"}
                              {formatCurrency(cents, currency, locale)}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                aria-label="Delete and reverse transaction"
                                disabled={isPending}
                                onClick={() => {
                                  startTransition(async () => {
                                    const res = await deleteTransactionAction(tx.id);
                                    if (!res.ok) toast.error(res.error.message);
                                    else {
                                      toast.success("Transaction reversed & deleted");
                                      router.refresh();
                                    }
                                  });
                                }}
                                className="rounded p-1 text-ink-muted hover:text-danger cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Wallets */}
          <TabsContent value="wallets" className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setWalletOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Add Wallet</span>
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {data.accounts.map((acc) => (
                <Card key={acc.id}>
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-semibold text-ink">{acc.name}</p>
                        <p className="text-xs capitalize text-ink-muted">
                          {acc.account_type.replace("_", " ")}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          startTransition(async () => {
                            const res = await archiveFinanceAccount(acc.id);
                            if (!res.ok) toast.error(res.error.message);
                            else {
                              toast.success("Wallet archived");
                              router.refresh();
                            }
                          });
                        }}
                        className="text-xs text-ink-muted hover:text-danger cursor-pointer"
                      >
                        Archive
                      </button>
                    </div>
                    <p className="mt-4 font-mono text-2xl font-semibold text-ink tabular-nums">
                      {formatCurrency(parseSignedMoneyToCents(acc.current_balance), currency, locale)}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          {/* Budgets */}
          <TabsContent value="budgets" className="space-y-4">
            <div className="flex justify-between items-center">
              <p className="text-xs text-ink-secondary">
                Alerts fire automatically in your notification bell when spending crosses threshold
                or 100%.
              </p>
              <Button size="sm" onClick={() => setBudgetOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Set Monthly Budget</span>
              </Button>
            </div>

            {data.budgets.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No budgets configured for this month"
                description="Set monthly category caps to monitor spending pacing and trigger automated alerts."
                action={
                  <Button size="sm" onClick={() => setBudgetOpen(true)}>
                    Set First Budget
                  </Button>
                }
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {data.budgets.map((b) => (
                  <Card key={b.id}>
                    <CardContent className="p-4 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-ink">{b.categoryName}</span>
                          {b.status === "exceeded" && <Badge variant="danger">Exceeded</Badge>}
                          {b.status === "warning" && <Badge variant="warning">Near Limit</Badge>}
                        </div>
                        <button
                          type="button"
                          aria-label={`Delete ${b.categoryName} budget`}
                          onClick={() => {
                            startTransition(async () => {
                              await deleteBudgetAction(b.id);
                              router.refresh();
                            });
                          }}
                          className="text-ink-muted hover:text-danger cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <Progress
                        value={b.pctUsed}
                        indicatorClassName={
                          b.status === "exceeded"
                            ? "bg-danger"
                            : b.status === "warning"
                              ? "bg-warning"
                              : "bg-brand"
                        }
                      />
                      <div className="flex items-center justify-between font-mono text-xs text-ink-secondary tabular-nums">
                        <span>
                          {formatCurrency(b.spentCents, currency, locale)} /{" "}
                          {formatCurrency(b.limitCents, currency, locale)}
                        </span>
                        <span>{b.pctUsed}%</span>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Recurring */}
          <TabsContent value="recurring" className="space-y-4">
            <div className="flex justify-end">
              <Button size="sm" onClick={() => setRecurringOpen(true)}>
                <Plus className="h-4 w-4" />
                <span>Add Recurring Bill / Income</span>
              </Button>
            </div>
            {data.recurring.length === 0 ? (
              <EmptyState
                icon={RefreshCw}
                title="No recurring templates"
                description="Schedule rent, subscriptions, or salary so bills show on your Calendar and post idempotently."
              />
            ) : (
              <Card>
                <CardContent className="p-0 divide-y divide-border-hairline">
                  {data.recurring.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-ink">{rec.merchant_or_title}</p>
                        <p className="text-xs text-ink-muted font-mono tabular-nums">
                          {rec.frequency} · Next due: {rec.next_run_date}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold tabular-nums">
                          {rec.type === "income" ? "+" : "-"}
                          {formatCurrency(parseMoneyToCents(rec.amount), currency, locale)}
                        </span>
                        <Button
                          size="sm"
                          variant="secondary"
                          disabled={isPending || !rec.is_active}
                          onClick={() => {
                            startTransition(async () => {
                              const res = await postRecurringTransactionNow(rec.id);
                              if (!res.ok) toast.error(res.error.message);
                              else {
                                toast.success(`Posted! Next due ${res.data.nextRunDate}`);
                                router.refresh();
                              }
                            });
                          }}
                        >
                          <Play className="h-3 w-3" />
                          <span>Post Now</span>
                        </Button>
                        <Switch
                          checked={rec.is_active}
                          aria-label={`Toggle ${rec.merchant_or_title}`}
                          onCheckedChange={(checked) => {
                            startTransition(async () => {
                              await toggleRecurringTransactionAction(rec.id, checked);
                              router.refresh();
                            });
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Savings & Debts */}
          <TabsContent value="savings" className="grid gap-5 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <PiggyBank className="h-4 w-4 text-positive" />
                    <span>Savings Goals</span>
                  </CardTitle>
                  <CardDescription>Link savings progress directly to long-term goals.</CardDescription>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setSavingsOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.savingsGoals.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">No savings goals yet.</p>
                ) : (
                  data.savingsGoals.map((sg) => {
                    const cur = parseMoneyToCents(sg.current_amount);
                    const target = parseMoneyToCents(sg.target_amount);
                    const pct = percentageOf(cur, target);
                    return (
                      <div key={sg.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-ink">{sg.name}</span>
                          <span className="font-mono text-xs text-ink-secondary tabular-nums">
                            {formatCurrency(cur, currency, locale)} /{" "}
                            {formatCurrency(target, currency, locale)} ({pct}%)
                          </span>
                        </div>
                        <Progress value={pct} indicatorClassName="bg-positive" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <CreditCard className="h-4 w-4 text-warning" />
                    <span>Debt Tracking</span>
                  </CardTitle>
                  <CardDescription>Monitor principal payoff progress and APR.</CardDescription>
                </div>
                <Button size="sm" variant="secondary" onClick={() => setDebtOpen(true)}>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add</span>
                </Button>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.debts.length === 0 ? (
                  <p className="py-6 text-center text-xs text-ink-muted">No debts tracked.</p>
                ) : (
                  data.debts.map((debt) => {
                    const principal = parseMoneyToCents(debt.principal_amount);
                    const remaining = parseMoneyToCents(debt.remaining_amount);
                    const paidPct = percentageOf(Math.max(0, principal - remaining), principal);
                    return (
                      <div key={debt.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-ink">
                            {debt.name}{" "}
                            <span className="text-xs text-ink-muted">({debt.interest_rate_apr}% APR)</span>
                          </span>
                          <span className="font-mono text-xs text-ink-secondary tabular-nums">
                            {formatCurrency(remaining, currency, locale)} left
                          </span>
                        </div>
                        <Progress value={paidPct} indicatorClassName="bg-brand" />
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Log Transaction Dialog */}
      <Dialog open={txOpen} onOpenChange={setTxOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Log Transaction</DialogTitle>
            <DialogDescription>Updates wallet balance and checks budgets atomically.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              {(["expense", "income"] as const).map((t) => (
                <Button
                  key={t}
                  type="button"
                  variant={txType === t ? "default" : "secondary"}
                  onClick={() => setTxType(t)}
                  className="capitalize"
                >
                  {t}
                </Button>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Wallet</Label>
                <Select value={txAccountId} onValueChange={setTxAccountId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="tx-amount">Amount ({currency})</Label>
                <Input
                  id="tx-amount"
                  inputMode="decimal"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                  placeholder="0.00"
                  className="mt-1.5 font-mono tabular-nums"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Category</Label>
                <Select value={txCategoryId} onValueChange={setTxCategoryId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Uncategorized</SelectItem>
                    {data.categories
                      .filter((c) => c.type === txType)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="tx-date">Date</Label>
                <Input
                  id="tx-date"
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>

            <div>
              <Label htmlFor="tx-merchant">Merchant / Description</Label>
              <Input
                id="tx-merchant"
                value={txMerchant}
                onChange={(e) => setTxMerchant(e.target.value)}
                placeholder="Whole Foods, Monthly Salary..."
                className="mt-1.5"
              />
            </div>

            {data.savingsGoals.length > 0 && (
              <div>
                <Label>Apply to Savings Goal (optional)</Label>
                <Select value={txSavingsGoalId} onValueChange={setTxSavingsGoalId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {data.savingsGoals.map((sg) => (
                      <SelectItem key={sg.id} value={sg.id}>
                        {sg.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {data.debts.length > 0 && txType === "expense" && (
              <div>
                <Label>Apply as Debt Payment (optional)</Label>
                <Select value={txDebtId} onValueChange={setTxDebtId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {data.debts
                      .filter((d) => d.status === "active")
                      .map((d) => (
                        <SelectItem key={d.id} value={d.id}>
                          {d.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setTxOpen(false)}>
              Cancel
            </Button>
            <Button disabled={isPending} onClick={handleRecordTransaction}>
              Save Transaction
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Transfer Dialog */}
      <Dialog open={transferOpen} onOpenChange={setTransferOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Transfer Between Wallets</DialogTitle>
            <DialogDescription>
              Creates paired transfer entries without distorting monthly spending or income.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>From Wallet</Label>
              <Select value={fromAcc} onValueChange={setFromAcc}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>To Wallet</Label>
              <Select value={toAcc} onValueChange={setToAcc}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {data.accounts.map((a) => (
                    <SelectItem key={a.id} value={a.id}>
                      {a.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="tr-amt">Amount ({currency})</Label>
              <Input
                id="tr-amt"
                inputMode="decimal"
                value={transferAmount}
                onChange={(e) => setTransferAmount(e.target.value)}
                placeholder="500.00"
                className="mt-1.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <Label htmlFor="tr-notes">Notes</Label>
              <Input
                id="tr-notes"
                value={transferNotes}
                onChange={(e) => setTransferNotes(e.target.value)}
                placeholder="Monthly savings transfer"
                className="mt-1.5"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setTransferOpen(false)}>
              Cancel
            </Button>
            <Button disabled={isPending} onClick={handleTransfer}>
              Execute Transfer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Wallet Dialog */}
      <Dialog open={walletOpen} onOpenChange={setWalletOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Wallet</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="w-name">Name</Label>
              <Input
                id="w-name"
                value={walletName}
                onChange={(e) => setWalletName(e.target.value)}
                placeholder="Primary Checking"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label>Account Type</Label>
              <Select value={walletType} onValueChange={(v) => setWalletType(v as typeof walletType)}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="checking">Checking</SelectItem>
                  <SelectItem value="savings">Savings</SelectItem>
                  <SelectItem value="cash">Cash</SelectItem>
                  <SelectItem value="credit_card">Credit Card</SelectItem>
                  <SelectItem value="investment">Investment</SelectItem>
                  <SelectItem value="other">Other</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="w-bal">Initial Balance ({currency})</Label>
              <Input
                id="w-bal"
                inputMode="decimal"
                value={walletBalance}
                onChange={(e) => setWalletBalance(e.target.value)}
                className="mt-1.5 font-mono tabular-nums"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setWalletOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createFinanceAccount({
                    name: walletName,
                    accountType: walletType,
                    initialBalance: walletBalance,
                    color: "#2563EB",
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setWalletName("");
                    setWalletOpen(false);
                    toast.success("Wallet added");
                    router.refresh();
                  }
                });
              }}
            >
              Create Wallet
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Budget Dialog */}
      <Dialog open={budgetOpen} onOpenChange={setBudgetOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Set Monthly Budget</DialogTitle>
            <DialogDescription>Month: {data.monthDate.slice(0, 7)}</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label>Expense Category</Label>
              <Select value={budgetCatId} onValueChange={setBudgetCatId}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {expenseCategories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="b-limit">Monthly Limit ({currency})</Label>
              <Input
                id="b-limit"
                inputMode="decimal"
                value={budgetLimit}
                onChange={(e) => setBudgetLimit(e.target.value)}
                placeholder="450.00"
                className="mt-1.5 font-mono tabular-nums"
              />
            </div>
            <div>
              <Label htmlFor="b-warn">Warning Alert Threshold (%)</Label>
              <Input
                id="b-warn"
                type="number"
                min={1}
                max={100}
                value={budgetThreshold}
                onChange={(e) => setBudgetThreshold(e.target.value)}
                className="mt-1.5 font-mono tabular-nums"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setBudgetOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await upsertBudgetAction({
                    categoryId: budgetCatId,
                    monthDate: data.monthDate,
                    limitAmount: budgetLimit,
                    alertThresholdPct: Number(budgetThreshold) || 80,
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setBudgetLimit("");
                    setBudgetOpen(false);
                    toast.success("Budget saved");
                    router.refresh();
                  }
                });
              }}
            >
              Save Budget
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Recurring Dialog */}
      <Dialog open={recurringOpen} onOpenChange={setRecurringOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>New Recurring Template</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="rec-title">Title / Merchant</Label>
              <Input
                id="rec-title"
                value={recTitle}
                onChange={(e) => setRecTitle(e.target.value)}
                placeholder="Rent, Gym Membership, Salary..."
                className="mt-1.5"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Type</Label>
                <Select value={recType} onValueChange={(v) => setRecType(v as "expense" | "income")}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="expense">Expense</SelectItem>
                    <SelectItem value="income">Income</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="rec-amt">Amount ({currency})</Label>
                <Input
                  id="rec-amt"
                  value={recAmount}
                  onChange={(e) => setRecAmount(e.target.value)}
                  placeholder="1200.00"
                  className="mt-1.5 font-mono"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Wallet</Label>
                <Select value={recAccountId} onValueChange={setRecAccountId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {data.accounts.map((a) => (
                      <SelectItem key={a.id} value={a.id}>
                        {a.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>Frequency</Label>
                <Select value={recFreq} onValueChange={(v) => setRecFreq(v as typeof recFreq)}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="weekly">Weekly</SelectItem>
                    <SelectItem value="biweekly">Biweekly</SelectItem>
                    <SelectItem value="monthly">Monthly</SelectItem>
                    <SelectItem value="quarterly">Quarterly</SelectItem>
                    <SelectItem value="yearly">Yearly</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>Category</Label>
                <Select value={recCategoryId} onValueChange={setRecCategoryId}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Uncategorized</SelectItem>
                    {data.categories
                      .filter((c) => c.type === recType)
                      .map((c) => (
                        <SelectItem key={c.id} value={c.id}>
                          {c.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="rec-next">Next Due Date</Label>
                <Input
                  id="rec-next"
                  type="date"
                  value={recNextDate}
                  onChange={(e) => setRecNextDate(e.target.value)}
                  className="mt-1.5"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setRecurringOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createRecurringTransactionAction({
                    accountId: recAccountId,
                    categoryId: recCategoryId === "none" ? null : recCategoryId,
                    type: recType,
                    amount: recAmount,
                    merchantOrTitle: recTitle,
                    frequency: recFreq,
                    nextRunDate: recNextDate,
                    autoPost: false,
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setRecTitle("");
                    setRecAmount("");
                    setRecurringOpen(false);
                    toast.success("Recurring template created");
                    router.refresh();
                  }
                });
              }}
            >
              Save Template
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Savings Goal Dialog */}
      <Dialog open={savingsOpen} onOpenChange={setSavingsOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>New Savings Goal</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="sg-name">Name</Label>
              <Input
                id="sg-name"
                value={savName}
                onChange={(e) => setSavName(e.target.value)}
                placeholder="Emergency Fund"
                className="mt-1.5"
              />
            </div>
            <div className="grid gap-3 grid-cols-2">
              <div>
                <Label htmlFor="sg-target">Target ({currency})</Label>
                <Input
                  id="sg-target"
                  value={savTarget}
                  onChange={(e) => setSavTarget(e.target.value)}
                  placeholder="10000.00"
                  className="mt-1.5 font-mono"
                />
              </div>
              <div>
                <Label htmlFor="sg-cur">Saved So Far</Label>
                <Input
                  id="sg-cur"
                  value={savCurrent}
                  onChange={(e) => setSavCurrent(e.target.value)}
                  className="mt-1.5 font-mono"
                />
              </div>
            </div>
            <div>
              <Label>Link to Life Goal (optional)</Label>
              <Select value={savGoalId} onValueChange={setSavGoalId}>
                <SelectTrigger className="mt-1.5">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No linked goal</SelectItem>
                  {data.goals.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.title}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setSavingsOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createSavingsGoalAction({
                    name: savName,
                    targetAmount: savTarget,
                    currentAmount: savCurrent,
                    goalId: savGoalId === "none" ? null : savGoalId,
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setSavName("");
                    setSavTarget("");
                    setSavingsOpen(false);
                    toast.success("Savings goal added");
                    router.refresh();
                  }
                });
              }}
            >
              Create
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Debt Dialog */}
      <Dialog open={debtOpen} onOpenChange={setDebtOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Add Debt Account</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="d-name">Name</Label>
              <Input
                id="d-name"
                value={debtName}
                onChange={(e) => setDebtName(e.target.value)}
                placeholder="Student Loan"
                className="mt-1.5"
              />
            </div>
            <div>
              <Label htmlFor="d-lender">Lender</Label>
              <Input
                id="d-lender"
                value={debtLender}
                onChange={(e) => setDebtLender(e.target.value)}
                className="mt-1.5"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label htmlFor="d-prin">Principal</Label>
                <Input
                  id="d-prin"
                  value={debtPrincipal}
                  onChange={(e) => setDebtPrincipal(e.target.value)}
                  placeholder="15000.00"
                  className="mt-1.5 font-mono"
                />
              </div>
              <div>
                <Label htmlFor="d-rem">Remaining</Label>
                <Input
                  id="d-rem"
                  value={debtRemaining}
                  onChange={(e) => setDebtRemaining(e.target.value)}
                  placeholder="8500.00"
                  className="mt-1.5 font-mono"
                />
              </div>
            </div>
            <div>
              <Label htmlFor="d-apr">Interest APR (%)</Label>
              <Input
                id="d-apr"
                value={debtApr}
                onChange={(e) => setDebtApr(e.target.value)}
                className="mt-1.5 font-mono"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setDebtOpen(false)}>
              Cancel
            </Button>
            <Button
              disabled={isPending}
              onClick={() => {
                startTransition(async () => {
                  const res = await createDebtAction({
                    name: debtName,
                    lender: debtLender,
                    principalAmount: debtPrincipal,
                    remainingAmount: debtRemaining,
                    interestRateApr: debtApr,
                    minimumPayment: "0.00",
                  });
                  if (!res.ok) toast.error(res.error.message);
                  else {
                    setDebtName("");
                    setDebtPrincipal("");
                    setDebtRemaining("");
                    setDebtOpen(false);
                    toast.success("Debt account added");
                    router.refresh();
                  }
                });
              }}
            >
              Add Debt
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
