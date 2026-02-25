import { type Pool } from "@shared/schema";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Users, DollarSign, Calendar, ArrowRight } from "lucide-react";
import { useJoinPool } from "@/hooks/use-pools";
import { format } from "date-fns";
import { Badge } from "@/components/ui/badge";

interface Props {
  pool: Pool & { membersCount?: number; isJoined?: boolean };
  compact?: boolean;
}

export function PoolCard({ pool, compact = false }: Props) {
  const joinPool = useJoinPool();
  
  const isFull = (pool.membersCount || 0) >= pool.maxMembers;
  const isPending = pool.status === 'pending';
  
  const handleJoin = () => {
    if (confirm("Are you sure you want to join this pool? You will be committed to weekly contributions.")) {
      joinPool.mutate({ poolId: pool.id });
    }
  };

  return (
    <Card className="group relative overflow-hidden transition-all duration-300 hover:shadow-xl hover:-translate-y-1 border-slate-200">
      {/* Decorative gradient header */}
      <div className="absolute top-0 left-0 w-full h-1.5 bg-gradient-to-r from-primary via-secondary to-accent" />
      
      <CardHeader className="pb-2">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="text-lg font-bold font-display text-slate-800 group-hover:text-primary transition-colors">
              {pool.name}
            </h3>
            <div className="flex items-center gap-2 mt-1">
              <Badge variant="secondary" className="bg-slate-100 text-slate-600 hover:bg-slate-200">
                {pool.maxMembers} Members
              </Badge>
              {pool.isDefault && (
                <Badge variant="outline" className="text-xs border-primary/20 text-primary">
                  Official
                </Badge>
              )}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xl font-bold text-emerald-600 flex items-center justify-end">
              <span className="text-sm font-normal text-slate-400 mr-1">$</span>
              {pool.contributionAmount / 100}
            </div>
            <div className="text-xs text-muted-foreground">weekly</div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="py-4">
        <div className="space-y-3">
          <div className="flex items-center justify-between text-sm">
            <span className="flex items-center text-slate-500">
              <Users className="w-4 h-4 mr-2 text-slate-400" />
              Members
            </span>
            <span className="font-medium">
              {pool.membersCount || 0} / {pool.maxMembers}
            </span>
          </div>
          
          <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
            <div 
              className="bg-secondary h-full rounded-full transition-all duration-500"
              style={{ width: `${((pool.membersCount || 0) / pool.maxMembers) * 100}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-sm pt-2">
            <span className="flex items-center text-slate-500">
              <DollarSign className="w-4 h-4 mr-2 text-slate-400" />
              Total Payout
            </span>
            <span className="font-bold text-slate-700">
              ${(pool.contributionAmount * pool.maxMembers) / 100}
            </span>
          </div>
          
          {!compact && (
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center text-slate-500">
                <Calendar className="w-4 h-4 mr-2 text-slate-400" />
                Start Date
              </span>
              <span className="text-slate-700">
                {pool.startDate ? format(new Date(pool.startDate), 'MMM d, yyyy') : 'When full'}
              </span>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="pt-2">
        {pool.isJoined ? (
          <Button variant="outline" className="w-full border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100 hover:text-emerald-800" disabled>
            Joined
          </Button>
        ) : (
          <Button 
            className="w-full bg-primary hover:bg-primary/90 text-white shadow-lg shadow-primary/20"
            onClick={handleJoin}
            disabled={isFull || !isPending || joinPool.isPending}
          >
            {joinPool.isPending ? "Joining..." : isFull ? "Pool Full" : "Join Pool"}
            {!isFull && !joinPool.isPending && <ArrowRight className="w-4 h-4 ml-2" />}
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
