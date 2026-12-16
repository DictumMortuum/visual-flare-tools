import React, { useEffect, useMemo, useState } from 'react';
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Bookmark,
  BookmarkCheck,
  BookmarkPlus,
  Check,
  Copy,
  ExternalLink,
  Gift,
  ImageOff,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { useForm } from "react-hook-form";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { toast } from 'sonner';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { UserContext } from '../../../context';
import { cn } from "@/lib/utils";

const ENDPOINT = import.meta.env.VITE_APP_ENDPOINT;

const FILTERS = [
  { id: "all", label: "Όλα" },
  { id: "available", label: "Διαθέσιμα" },
  { id: "reserved", label: "Κρατημένα" },
];

// "maria.pap@mail.com" -> "maria.pap"
const displayName = (email = "") => email.split("@")[0] || email;

const hostname = (url = "") => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};

// One entry per owner, biggest list first.
const groupByOwner = (items) => {
  const owners = new Map();
  items.forEach((item) => {
    if (!item.email) return;
    const owner = owners.get(item.email) || { email: item.email, total: 0, available: 0 };
    owner.total += 1;
    if (item.reserved !== true) owner.available += 1;
    owners.set(item.email, owner);
  });
  return [...owners.values()].sort((a, b) => b.total - a.total);
};

const WishlistRouter = () => {
  const { email } = useParams();
  return <Container email={email} />;
}

const Container = ({ email }) => {
  const navigate = useNavigate();

  useEffect(() => {
    if (email === null) {
      navigate("/login");
    }
  }, [email, navigate]);

  // One request serves both the list of owners and the items of the open list.
  const { data = [], isLoading, isError, refetch } = useQuery({
    queryKey: ["wishlist"],
    queryFn: async () => {
      const rs = await fetch(`${ENDPOINT}/rest/wishlist`);
      if (!rs.ok) throw new Error("Failed to load wishlists");
      const json = await rs.json();
      return Array.isArray(json) ? json : [];
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-36 w-full rounded-2xl" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => <Skeleton key={i} className="h-72 w-full rounded-2xl" />)}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <Card>
        <CardContent className="p-8 text-center space-y-4">
          <p className="text-muted-foreground">Δεν μπόρεσα να φορτώσω τα wishlists.</p>
          <Button variant="outline" onClick={() => refetch()}>Δοκίμασε ξανά</Button>
        </CardContent>
      </Card>
    );
  }

  return <Wishlist all={data} email={email} />
}

const Wishlist = ({ all, email }) => {
  const { state: { user } } = React.useContext(UserContext);
  const myEmail = user?.email;
  const isEditor = !!email && myEmail === email;
  const [copied, setCopied] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const filter = FILTERS.some((f) => f.id === searchParams.get("show")) ? searchParams.get("show") : "all";

  const owners = useMemo(() => groupByOwner(all), [all]);
  const items = useMemo(() => all.filter((item) => item.email === email), [all, email]);
  const availableCount = items.filter((item) => item.reserved !== true).length;
  const reservedCount = items.length - availableCount;
  const counts = { all: items.length, available: availableCount, reserved: reservedCount };

  const visible = items.filter((item) => {
    if (filter === "available") return item.reserved !== true;
    if (filter === "reserved") return item.reserved === true;
    return true;
  });

  // The signed-in user always gets a link to their own list, even while it is empty.
  const lists = myEmail && !owners.some((o) => o.email === myEmail)
    ? [{ email: myEmail, total: 0, available: 0 }, ...owners]
    : owners;

  const setFilter = (id) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (id === "all") next.delete("show");
      else next.set("show", id);
      return next;
    }, { replace: true });
  };

  const copyUrlToClipboard = () => {
    const wishlistUrl = `${window.location.origin}${window.location.pathname}#/wishlist/${email}`;
    navigator.clipboard.writeText(wishlistUrl).then(() => {
      setCopied(true);
      toast.success('Ο σύνδεσμος αντιγράφηκε!');
      setTimeout(() => setCopied(false), 2000);
    }).catch(err => {
      toast.error('Η αντιγραφή απέτυχε');
      console.error('Could not copy text: ', err);
    });
  };

  return (
    <div className="space-y-8">
      {/* Header of the open list */}
      <section className="wishlist-hero">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4 min-w-0">
            <div className="wishlist-avatar h-16 w-16 text-2xl shrink-0">
              {displayName(email).charAt(0).toUpperCase() || <Gift className="h-7 w-7" />}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                {isEditor ? "Το wishlist μου" : "Wishlist"}
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold truncate">{displayName(email)}</h2>
              <p className="text-sm text-muted-foreground truncate">{email}</p>
            </div>
          </div>
          <Button variant="outline" onClick={copyUrlToClipboard} className="shrink-0">
            {copied ? <Check className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}
            {copied ? "Αντιγράφηκε" : "Αντιγραφή συνδέσμου"}
          </Button>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-3">
          <Stat value={items.length} label="Αντικείμενα" />
          <Stat value={availableCount} label="Διαθέσιμα" tone="available" />
          <Stat value={reservedCount} label="Κρατημένα" tone="reserved" />
        </div>
      </section>

      {/* Links to every available wishlist */}
      {lists.length > 0 && (
        <section>
          <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Διαθέσιμα wishlists
          </h3>
          <nav className="flex flex-wrap gap-2" aria-label="Διαθέσιμα wishlists">
            {lists.map((owner) => {
              const active = owner.email === email;
              return (
                <Link
                  key={owner.email}
                  to={`/wishlist/${owner.email}`}
                  aria-current={active ? "page" : undefined}
                  title={owner.email}
                  className={cn("wishlist-chip", active && "wishlist-chip-active")}
                >
                  <span className="wishlist-avatar h-7 w-7 text-xs">
                    {displayName(owner.email).charAt(0).toUpperCase()}
                  </span>
                  <span className="font-medium">
                    {owner.email === myEmail ? "Η λίστα μου" : displayName(owner.email)}
                  </span>
                  <span className="wishlist-chip-count">{owner.total}</span>
                </Link>
              );
            })}
          </nav>
        </section>
      )}

      {isEditor && <AddForm email={email} user_id={email} />}

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-lg font-semibold">Αντικείμενα</h3>
          <div className="inline-flex rounded-full border bg-muted/50 p-1" role="group" aria-label="Φίλτρο">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={cn(
                  "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                  filter === f.id
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {f.label} <span className="opacity-60">{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <Card className="rounded-2xl border-dashed">
            <CardContent className="flex flex-col items-center gap-3 p-10 text-center text-muted-foreground">
              <Gift className="h-10 w-10 opacity-50" />
              <p>
                {items.length === 0
                  ? (isEditor
                    ? "Το wishlist σου είναι άδειο. Πρόσθεσε το πρώτο σου αντικείμενο!"
                    : "Αυτό το wishlist είναι ακόμα άδειο.")
                  : "Δεν υπάρχουν αντικείμενα σε αυτό το φίλτρο."}
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((item) => (
              <WishlistItem key={item.id} item={item} isEditor={isEditor} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

const Stat = ({ value, label, tone }) => (
  <div className={cn("wishlist-stat", tone && `wishlist-stat-${tone}`)}>
    <div className="text-2xl font-bold leading-none">{value}</div>
    <div className="mt-1 text-xs text-muted-foreground">{label}</div>
  </div>
);

const WishlistItem = ({ item, isEditor }) => {
  const [imageFailed, setImageFailed] = useState(false);
  const reserved = item.reserved === true;

  return (
    <Card className={cn("wishlist-card group", reserved && "wishlist-card-reserved")}>
      <div className="relative aspect-video w-full overflow-hidden bg-muted">
        {item.url && !imageFailed ? (
          <img
            src={`${ENDPOINT}/rest/wishlist/${item.id}/screenshot`}
            alt={item.name}
            loading="lazy"
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-105"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="h-8 w-8 opacity-50" />
            <span className="text-xs">Χωρίς προεπισκόπηση</span>
          </div>
        )}
        <span className={cn("wishlist-badge", reserved ? "wishlist-badge-reserved" : "wishlist-badge-available")}>
          {reserved ? "Κρατημένο" : "Διαθέσιμο"}
        </span>
      </div>

      <CardContent className="flex flex-1 flex-col p-4">
        <h4 className="font-semibold leading-snug line-clamp-2" title={item.name}>{item.name}</h4>
        {item.url && (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 inline-flex max-w-full items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground hover:underline"
          >
            <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{hostname(item.url)}</span>
          </a>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-4">
          <div className="flex gap-1">
            {isEditor && <DeleteButton id={item.id} name={item.name} />}
            {isEditor && <RefreshScreenshotButton id={item.id} onDone={() => setImageFailed(false)} />}
          </div>
          <ReserveButton item={item} />
        </div>
      </CardContent>
    </Card>
  )
}

const DeleteButton = ({ id, name }) => {
  const queryClient = useQueryClient();

  const { isPending, mutate } = useMutation({
    mutationFn: () => fetch(`${ENDPOINT}/rest/wishlist/${id}`, {
      method: "DELETE",
    }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
    onError: () => {
      toast.error('Κάτι πήγε στραβά, δοκίμασε ξανά');
    }
  });

  const onClick = () => {
    if (window.confirm(`Να αφαιρεθεί το «${name}» από το wishlist;`)) {
      mutate();
    }
  }

  return (
    <Button
      size="icon"
      variant="ghost"
      className="h-9 w-9 text-muted-foreground hover:text-destructive"
      disabled={isPending}
      onClick={onClick}
      aria-label="Αφαίρεση"
      title="Αφαίρεση"
    >
      <Trash2 className="h-4 w-4" />
    </Button>
  );
}

const ReserveButton = ({ item }) => {
  const queryClient = useQueryClient();
  const reserved = item.reserved === true;

  const { isPending, mutate } = useMutation({
    mutationFn: (payload) => fetch(`${ENDPOINT}/rest/wishlist/${item.id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    }).then(res => res.json()),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
    onError: () => {
      toast.error('Κάτι πήγε στραβά, δοκίμασε ξανά');
    }
  });

  const toggleReserve = () => {
    mutate({
      ...item,
      reserved: !reserved,
    });
  }

  return (
    <Button
      size="sm"
      disabled={isPending}
      variant={reserved ? "secondary" : "default"}
      onClick={toggleReserve}
    >
      {reserved ? <BookmarkCheck className="mr-1.5 h-4 w-4" /> : <Bookmark className="mr-1.5 h-4 w-4" />}
      {reserved ? "Κρατημένο" : "Κράτηση"}
    </Button>
  )
}

const RefreshScreenshotButton = ({ id, onDone }) => {
  const queryClient = useQueryClient();

  const { isPending, mutate } = useMutation({
    mutationFn: () => fetch(`${ENDPOINT}/rest/wishlist/${id}/screenshot`, {
      method: "PUT",
    }).then(res => res.json()),
    onSuccess: () => {
      onDone?.();
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
    onError: () => {
      toast.error('Κάτι πήγε στραβά, δοκίμασε ξανά');
    }
  });

  return (
    <Button
      size="icon"
      variant="ghost"
      className="h-9 w-9 text-muted-foreground hover:text-foreground"
      disabled={isPending}
      onClick={() => mutate()}
      aria-label="Ανανέωση εικόνας"
      title="Ανανέωση εικόνας"
    >
      <RefreshCw className={cn("h-4 w-4", isPending && "animate-spin")} />
    </Button>
  )
}

const AddForm = ({ email, user_id }) => {
  const queryClient = useQueryClient();

  const form = useForm({
    defaultValues: {
      name: "",
      url: "",
    },
  });

  const { isPending, mutate } = useMutation({
    mutationFn: ({ name, url }) => fetch(`${ENDPOINT}/rest/wishlist`, {
      method: "POST",
      body: JSON.stringify({
        user_id,
        email,
        name,
        url,
        reserved: false,
        screenshot: "",
      })
    }).then(res => res.json()),
    onSuccess: () => {
      toast.success('Το αντικείμενο προστέθηκε στο wishlist σου');
      form.reset();
      queryClient.invalidateQueries({ queryKey: ['wishlist'] });
    },
    onError: () => {
      toast.error('Κάτι πήγε στραβά, δοκίμασε ξανά');
    }
  });

  const handleSubmit = (values) => {
    mutate({ name: values.name.trim(), url: values.url.trim() });
  }

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm">
      <h3 className="mb-4 flex items-center gap-2 text-lg font-semibold">
        <BookmarkPlus className="h-5 w-5" />
        Πρόσθεσε στο wishlist σου
      </h3>
      <Form {...form}>
        <form
          onSubmit={form.handleSubmit(handleSubmit)}
          className="grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-start"
        >
          <FormField
            control={form.control}
            name="name"
            rules={{ validate: (v) => v.trim().length > 0 || "Γράψε ένα όνομα" }}
            render={({ field }) => (
              <FormItem>
                <FormLabel>Όνομα</FormLabel>
                <FormControl>
                  <Input placeholder="π.χ. Ark Nova" {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <FormField
            control={form.control}
            name="url"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Σύνδεσμος</FormLabel>
                <FormControl>
                  <Input placeholder="https://..." {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <Button type="submit" disabled={isPending} className="md:mt-8">
            <BookmarkPlus className="mr-2 h-4 w-4" />
            {isPending ? "Προσθήκη..." : "Προσθήκη"}
          </Button>
        </form>
      </Form>
    </section>
  )
}

export default Container;
export {
  WishlistRouter
};
