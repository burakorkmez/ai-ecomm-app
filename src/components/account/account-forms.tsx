"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { StarIcon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { user } from "@/lib/fake-data";
import { cn } from "@/lib/utils";

// ponytail: every submit here is a fake toast; Phase 2/7 wire them to Neon Auth + server actions.

export function ProfileForm() {
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        toast.success("Profile updated");
      }}
    >
      <div className="space-y-2">
        <Label htmlFor="name">Full name</Label>
        <Input id="name" name="name" defaultValue={user.name} autoComplete="name" required />
      </div>
      <div className="space-y-2">
        <Label htmlFor="email">Email</Label>
        <Input id="email" type="email" defaultValue={user.email} readOnly className="bg-muted/60 text-muted-foreground" />
        <p className="text-xs text-muted-foreground">Your email is tied to how you sign in, so it can’t be changed here.</p>
      </div>
      <Button type="submit" className="rounded-full px-5">
        Save changes
      </Button>
    </form>
  );
}

export function DeleteAccountDialog() {
  const router = useRouter();
  return (
    <AlertDialog>
      <AlertDialogTrigger render={<Button variant="destructive" className="rounded-full px-5" />}>
        Delete account
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Delete your account?</AlertDialogTitle>
          <AlertDialogDescription>
            This permanently deletes your profile, cart, wishlist, reviews and AI conversations. Past orders are kept
            for our accounting records but will no longer be linked to you. This can’t be undone.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my account</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            onClick={() => {
              toast("Account deleted", { description: "We’re sorry to see you go." });
              router.push("/");
            }}
          >
            Delete account
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ReviewDialog({ product }: { product: { name: string; image: string } }) {
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(5);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={<Button variant="outline" size="sm" className="rounded-full" />}>Write a review</DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-heading text-2xl font-medium">Write a review</DialogTitle>
          <DialogDescription>Reviews from verified purchases appear on the product page right away.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            setOpen(false);
            toast.success("Thanks for your review", { description: `It’s now live on ${product.name}.` });
          }}
        >
          <div className="flex items-center gap-3 rounded-xl border bg-card p-2">
            <span className="relative size-12 overflow-hidden rounded-lg bg-muted">
              <Image src={product.image} alt="" fill sizes="48px" className="object-cover" />
            </span>
            <span className="text-sm">
              <span className="block font-medium">{product.name}</span>
              <span className="text-xs text-muted-foreground">Verified purchase</span>
            </span>
          </div>
          <div className="space-y-2">
            <Label>Your rating</Label>
            <div role="radiogroup" aria-label="Rating" className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={rating === n}
                  aria-label={`${n} star${n > 1 ? "s" : ""}`}
                  onClick={() => setRating(n)}
                  className="rounded p-0.5 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <StarIcon className={cn("size-6 text-caramel", n <= rating && "fill-caramel")} />
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-title">Title</Label>
            <Input id="review-title" placeholder="Sum it up in a few words" required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="review-body">Review</Label>
            <Textarea id="review-body" rows={4} placeholder="How does it look, feel and wear?" required />
          </div>
          <DialogFooter>
            <Button type="submit" className="rounded-full px-5">
              Post review
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
