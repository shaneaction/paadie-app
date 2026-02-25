import { motion } from "framer-motion";
import { type UserReliability } from "@shared/schema";
import { ShieldCheck, TrendingUp, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

interface Props {
  reliability: UserReliability;
}

export function ReliabilityScore({ reliability }: Props) {
  // Determine color based on score
  const getScoreColor = (score: number) => {
    if (score >= 90) return "text-emerald-600";
    if (score >= 70) return "text-amber-600";
    return "text-rose-600";
  };

  const getProgressColor = (score: number) => {
    if (score >= 90) return "bg-emerald-500";
    if (score >= 70) return "bg-amber-500";
    return "bg-rose-500";
  };

  return (
    <Card className="overflow-hidden border-none shadow-xl shadow-slate-200/50 bg-white">
      <CardHeader className="bg-slate-50/50 pb-8 border-b border-slate-100">
        <div className="flex items-center justify-between">
          <CardTitle className="text-lg font-bold text-slate-700 flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-primary" />
            Reliability Score
          </CardTitle>
          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-white border shadow-sm ${getScoreColor(reliability.score)}`}>
            {reliability.tier} Tier
          </span>
        </div>
      </CardHeader>
      
      <CardContent className="relative pt-6">
        <div className="absolute -top-6 left-6 w-12 h-12 bg-white rounded-xl shadow-lg border border-slate-100 flex items-center justify-center transform -rotate-6">
          <TrendingUp className="w-6 h-6 text-primary" />
        </div>

        <div className="mt-2 text-center">
          <motion.div 
            initial={{ scale: 0.8, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`text-5xl font-display font-bold ${getScoreColor(reliability.score)}`}
          >
            {reliability.score}
          </motion.div>
          <p className="text-sm text-muted-foreground mt-1">Current Score</p>
        </div>

        <div className="mt-6 space-y-2">
          <div className="flex justify-between text-xs font-medium text-slate-500">
            <span>Needs Improvement</span>
            <span>Excellent</span>
          </div>
          <Progress value={reliability.score} className="h-3 bg-slate-100" indicatorClassName={getProgressColor(reliability.score)} />
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4">
          <div className="bg-slate-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-slate-700">{reliability.completedPoolsCount}</div>
            <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Pools Completed</div>
          </div>
          <div className="bg-slate-50 rounded-lg p-3 text-center">
            <div className="text-2xl font-bold text-slate-700">{reliability.activeDefaults}</div>
            <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">Defaults</div>
          </div>
        </div>
        
        {reliability.isFrozen && (
          <div className="mt-4 p-3 bg-rose-50 text-rose-700 text-xs rounded-lg flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <p>Your account is currently frozen due to inactivity or missed payments. Contact support to restore access.</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
