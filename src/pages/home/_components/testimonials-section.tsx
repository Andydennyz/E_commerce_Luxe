import { motion } from "motion/react";
import { useInView } from "react-intersection-observer";
import { Star, Quote } from "lucide-react";
import GlassCard from "@/components/glass-card.tsx";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";
import { useWorkspace } from "@/components/providers/workspace.tsx";

export default function TestimonialsSection() {
  const { ref, inView } = useInView({ triggerOnce: true, threshold: 0.1 });
  const { slug } = useWorkspace();
  const reviews = useQuery(
    api.reviews.getRecentReviews,
    slug ? { workspaceSlug: slug } : {},
  );

  return (
    <section ref={ref} className="py-20 px-4 md:px-6 max-w-7xl mx-auto">
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={inView ? { opacity: 1, y: 0 } : {}}
        transition={{ duration: 0.6 }}
        className="text-center mb-12"
      >
        <span className="text-xs uppercase tracking-[0.3em] text-[oklch(0.72_0.2_330)] font-semibold">
          Real customer feedback
        </span>
        <h2
          className="text-3xl md:text-4xl font-black uppercase mt-2"
          style={{ fontFamily: "Orbitron, sans-serif" }}
        >
          CUSTOMER REVIEWS
        </h2>
      </motion.div>

      {reviews === undefined ? (
        <div className="grid md:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, i) => (
            <GlassCard key={i} className="h-48 animate-pulse" />
          ))}
        </div>
      ) : reviews.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground">
          No reviews yet. Subscribe to the newsletter and be the first to share your experience.
        </p>
      ) : (
        <div className="grid md:grid-cols-3 gap-6">
          {reviews.map((review, i) => (
            <motion.div
              key={review._id}
              initial={{ opacity: 0, y: 30 }}
              animate={inView ? { opacity: 1, y: 0 } : {}}
              transition={{ duration: 0.5, delay: i * 0.15 }}
            >
              <GlassCard glow="purple" className="p-6 h-full flex flex-col gap-4">
                <Quote className="w-6 h-6 text-primary/50" />
                <p className="font-semibold text-sm">{review.title}</p>
                <p className="text-muted-foreground text-sm leading-relaxed flex-1">{review.body}</p>
                <div className="flex mb-2">
                  {Array.from({ length: 5 }).map((_, j) => (
                    <Star
                      key={j}
                      className={`w-4 h-4 ${
                        j < review.rating
                          ? "fill-[oklch(0.75_0.15_60)] text-[oklch(0.75_0.15_60)]"
                          : "text-border"
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full border border-primary/30 bg-primary/10 flex items-center justify-center text-sm font-bold text-primary">
                    {review.userName.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-foreground">{review.userName}</p>
                    <p className="text-xs text-muted-foreground truncate">{review.productName}</p>
                  </div>
                </div>
              </GlassCard>
            </motion.div>
          ))}
        </div>
      )}
    </section>
  );
}
