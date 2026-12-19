"use client"

import { useState, useEffect, useMemo } from "react";
import { useUser, useFirestore, useDoc } from "@/firebase";
import { doc, updateDoc } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { 
  Check, 
  ChevronDown,
  Loader2, 
  Search, 
  X, 
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { INTERESTS, BROAD_CATEGORIES } from "@/lib/category-mapping";

export default function OnboardingPage() {
  const { user, loading: userLoading } = useUser();
  const db = useFirestore();
  const router = useRouter();
  const { toast } = useToast();
  
  const userDocRef = useMemo(() => {
    if (!user || !db) return null;
    return doc(db, "users", user.uid);
  }, [user, db]);

  const { data: profile } = useDoc(userDocRef);
  const isExistingUser = profile?.onboardingComplete === true;

  const [selected, setSelected] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [visibleCount, setVisibleCount] = useState(20);

  useEffect(() => {
    if (!userLoading && !user) {
      router.push("/login");
    }
  }, [user, userLoading, router]);

  useEffect(() => {
    if (profile?.interests) {
      setSelected(profile.interests);
    }
  }, [profile]);

  const filteredInterests = useMemo(() => {
    if (!searchQuery.trim()) return INTERESTS;
    return INTERESTS.filter(i => 
      i.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);
  const visibleInterests = filteredInterests.slice(0, visibleCount);

  const toggleInterest = (id: string) => {
    setSelected(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleComplete = () => {
    if (!user || !db || selected.length < 3) return;
    
    setSaving(true);
    const userRef = doc(db, "users", user.uid);
    const updateData = {
      interests: selected,
      onboardingComplete: true
    };

    updateDoc(userRef, updateData)
      .then(() => {
        toast({
          title: isExistingUser ? "Preferences updated!" : "Profile setup!",
          description: isExistingUser 
            ? "Your discovery feed has been refreshed." 
            : "Welcome to BESSITES. We've personalized your feed.",
        });
        router.push(isExistingUser ? "/home" : "/unlock-access");
      })
      .catch((e) => {
        toast({ variant: "destructive", title: "Update Failed", description: e.message });
        setSaving(false);
      });
  };

  if (userLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-12 h-12 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col items-center py-16 px-4 relative overflow-hidden">
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-[500px] bg-gradient-to-b from-primary/10 to-transparent pointer-events-none" />
      
      <div className="max-w-6xl w-full space-y-12 text-center relative z-10">
        <div className="space-y-4">
          <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter uppercase italic leading-none">
            {isExistingUser ? "Interest Preferences" : "Welcome to"} <span className="text-secondary">BES</span><span className="text-primary">SITES</span>
          </h1>
          <p className="text-muted-foreground text-xl max-w-2xl mx-auto font-medium">
            Pick at least <span className="text-white font-bold underline decoration-primary underline-offset-4">3 interests</span> from our 2,000-node registry.
          </p>
        </div>

        <div className="relative max-w-md mx-auto group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-muted-foreground group-focus-within:text-primary transition-colors" />
          <Input 
            placeholder="Search 2,000+ interests..." 
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleCount(20);
            }}
            className="pl-12 h-14 bg-white/5 border-white/10 rounded-2xl text-lg font-bold focus:ring-primary shadow-xl"
          />
          {searchQuery && (
            <button
              onClick={() => {
                setSearchQuery("");
                setVisibleCount(20);
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="relative pb-24">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {visibleInterests.length > 0 ? visibleInterests.map((interest) => {
              const isSelected = selected.includes(interest.name);
              const Icon = interest.icon;
              const sector = BROAD_CATEGORIES.find(b => b.id === interest.group);
              
              return (
                <Card 
                  key={interest.name}
                  onClick={() => toggleInterest(interest.name)}
                  className={cn(
                    "relative group cursor-pointer border-2 p-6 sm:p-8 transition-all duration-500 rounded-[2rem] sm:rounded-[3rem] overflow-hidden flex flex-col items-center gap-4 sm:gap-6 shadow-xl active:scale-95 animate-in fade-in slide-in-from-bottom-2",
                    isSelected 
                      ? "border-primary bg-primary/20 scale-[1.02]" 
                      : "border-white/5 bg-white/5 hover:border-white/20 hover:bg-white/[0.08]"
                  )}
                >
                  <div className={cn(
                    "p-4 sm:p-6 rounded-full transition-all duration-500 bg-white/5",
                    sector?.color || "text-white",
                    isSelected && "scale-110 rotate-6 bg-primary/10"
                  )}>
                    <Icon className="w-8 h-8 sm:w-10 sm:h-10" />
                  </div>
                  <div className="space-y-1 text-center">
                    <span className="font-bold text-white text-[10px] sm:text-xs uppercase tracking-widest leading-tight block">{interest.name}</span>
                    <span className="text-[8px] font-black uppercase tracking-tighter opacity-30 block">{sector?.name}</span>
                  </div>
                  
                  {isSelected && (
                    <div className="absolute top-4 right-4 bg-primary rounded-full p-1.5 shadow-xl animate-in zoom-in spin-in-12 duration-500">
                      <Check className="w-4 h-4 text-white" strokeWidth={5} />
                    </div>
                  )}
                </Card>
              );
            }) : (
              <div className="col-span-full py-12 text-center text-muted-foreground italic font-medium opacity-40">
                No interests match your search query.
              </div>
            )}
          </div>

          <div className="flex flex-col items-center gap-8 pt-8 pb-16">
            {visibleCount < filteredInterests.length && (
              <button
                type="button"
                onClick={() => setVisibleCount((count) => Math.min(count + 20, filteredInterests.length))}
                className="group relative flex flex-col items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white/75 transition-colors hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                aria-label="Show the next 20 interests"
              >
                <span className="absolute inset-0 rounded-full bg-primary/10 motion-safe:animate-pulse" />
                <span className="relative">Show 20 more interests</span>
                <ChevronDown className="relative h-5 w-5 motion-safe:animate-bounce" />
              </button>
            )}

            <Button
              onClick={handleComplete}
              disabled={selected.length < 3 || saving}
              className={cn(
                "rounded-full px-12 sm:px-20 py-8 text-xl font-black shadow-2xl transition-all h-auto min-w-[300px] uppercase tracking-widest italic",
                selected.length >= 3
                  ? "bg-primary hover:bg-primary/90 text-white glow-primary scale-110"
                  : "bg-white/10 text-muted-foreground opacity-50"
              )}
            >
              {saving ? <Loader2 className="w-8 h-8 animate-spin" /> : selected.length < 3 ? `Pick ${3 - selected.length} more` : isExistingUser ? "Save Changes" : "Next"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}