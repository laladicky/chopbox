import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Lock,
  Moon,
  Plus,
  Smartphone,
  Store,
  Sun,
  Utensils,
} from "lucide-react";
import usePageTitle from "@/hooks/usePageTitle";
import { supabase } from "@/lib/supabase";
import "./LandingPage.css";

const THEME_KEY = "cbx-landing-theme";

// Signed-out visitors can read active menu items but not vendor profiles, so the
// kitchens shown here are listed by hand. Only add kitchens that are approved.
const KITCHENS = {
  "c09f8213-0880-4123-bc97-c87cb203f6f3": "Oraios",
};

const STEPS = [
  {
    title: "Top up",
    text: "Add money with mobile money. You get Meal Credits (MC): 1 MC = 1 GHS.",
    icon: Smartphone,
  },
  {
    title: "It locks for food",
    text: "Meal Credits only buy food on ChopBox. They can't be cashed out.",
    icon: Lock,
  },
  {
    title: "Eat",
    text: "Order from a kitchen on ChopBox and a rider brings it to your drop-off point.",
    icon: Utensils,
  },
];

const PERKS = [
  {
    title: "Not stuck with one kitchen",
    text: "Your locked balance isn't tied to a vendor or a dish. Spend it with any kitchen on ChopBox.",
  },
  {
    title: "Food money stays food money",
    text: "Once it's locked, it can't go on airtime, data or anything else that isn't food.",
  },
  {
    title: "Brought to you",
    text: "Choose a hall, hostel or lecture block on the drop-off list and a campus rider meets you there.",
  },
  {
    title: "See every cedi",
    text: "Your top-ups and your orders are listed in your account, so you can see where your money went.",
  },
];

function getPortalUrl(subdomain) {
  const { hostname, protocol, port } = window.location;
  const isLocal = hostname === "localhost" || hostname.endsWith(".localhost");

  if (isLocal) {
    return `http://${subdomain}.localhost${port ? `:${port}` : ""}`;
  }

  return `${protocol}//${subdomain}.chopbox.club`;
}

// 1 MC = 1 GHS, so the same number is right for both.
function formatMc(value) {
  const amount = Number(value);
  return `${Number.isInteger(amount) ? amount : amount.toFixed(2)} MC`;
}

function getInitialTheme() {
  try {
    const stored = window.localStorage.getItem(THEME_KEY);
    if (stored === "light" || stored === "dark") return stored;
  } catch {
    // Storage can be blocked; fall back to the device setting.
  }

  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function useLandingTheme() {
  const [theme, setTheme] = useState(getInitialTheme);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);

    try {
      window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // The choice still applies for this visit.
    }
  };

  return [theme, toggleTheme];
}

function usePublicMenu() {
  const [menu, setMenu] = useState({ dishes: [], isLoading: true });

  useEffect(() => {
    let isMounted = true;

    async function loadMenu() {
      let dishes = [];

      try {
        const { data, error } = await supabase
          .from("vendor_menu_items")
          .select("id, vendor_profile_id, name, description, price_mc, image_url")
          .in("vendor_profile_id", Object.keys(KITCHENS))
          .eq("is_active", true)
          .order("created_at", { ascending: true });

        if (error) throw error;

        dishes = (data ?? [])
          .filter((item) => Number(item.price_mc) > 0)
          .map((item) => ({
            id: item.id,
            name: item.name,
            detail: item.description?.trim().replace(/^\((.*)\)$/, "$1") ?? "",
            kitchen: KITCHENS[item.vendor_profile_id],
            price: Number(item.price_mc),
            imageUrl: item.image_url,
          }));
      } catch (error) {
        // The page still works without the menu; no prices are guessed.
        console.warn("Unable to load the public menu.", error);
      }

      if (isMounted) setMenu({ dishes, isLoading: false });
    }

    loadMenu();

    return () => {
      isMounted = false;
    };
  }, []);

  return menu;
}

function DishCard({ dish, isPicked, onToggle }) {
  return (
    <article className="food">
      <div className="pic">
        {dish.imageUrl ? <img src={dish.imageUrl} alt={dish.name} /> : <Utensils aria-hidden="true" />}
      </div>
      <div className="info">
        <h3>{dish.name}</h3>
        <span className="k">{dish.kitchen}</span>
        {dish.detail ? <span className="k">{dish.detail}</span> : null}
        <span className="pr">{formatMc(dish.price)}</span>
        <button
          type="button"
          className={isPicked ? "add on" : "add"}
          aria-pressed={isPicked}
          aria-label={`Add ${dish.name} to your budget`}
          onClick={onToggle}
        >
          {isPicked ? <Check className="size-5" /> : <Plus className="size-5" />}
        </button>
      </div>
    </article>
  );
}

function LinkCard({ icon: Icon, title, text, href, label }) {
  return (
    <article className="food more">
      <div className="pic">
        <Icon aria-hidden="true" />
      </div>
      <div className="info">
        <div>
          <h3>{title}</h3>
          <p className="k">{text}</p>
        </div>
        <a className="btn pri" href={href}>{label}</a>
      </div>
    </article>
  );
}

function PhoneScreen({ step, amount, order, onStep }) {
  if (step === 0) {
    return (
      <>
        <div className="scr-top">
          Top up
          <b>{formatMc(amount)}</b>
          <span>with mobile money</span>
        </div>
        <div className="scr-body">
          <div className="pill"><span>You pay</span><b>GH₵ {amount}</b></div>
          <div className="pill"><span>You get</span><b>{formatMc(amount)}</b></div>
          <button type="button" className="btn" onClick={() => onStep(1)}>Lock it for food</button>
        </div>
      </>
    );
  }

  if (step === 1) {
    return (
      <>
        <div className="scr-top">
          Locked for food
          <b>{formatMc(amount)}</b>
          <span>Meal Credits</span>
        </div>
        <div className="scr-body">
          <div className="pill okk"><span>Not tied to one kitchen</span><Check className="size-4" /></div>
          <div className="pill okk"><span>Only spends on food</span><Check className="size-4" /></div>
          <button type="button" className="btn" onClick={() => onStep(2)}>Find food</button>
        </div>
      </>
    );
  }

  return (
    <>
      <div className="scr-top">
        {order ? "Left after this order" : "Ready to spend"}
        <b>{formatMc(Math.max(amount - (order?.total ?? 0), 0))}</b>
        <span>still locked for food</span>
      </div>
      <div className="scr-body">
        {order ? (
          <div className="pill"><span>{order.label}</span><b>{formatMc(order.total)}</b></div>
        ) : null}
        <div className="pill"><span>1. Kitchen cooks it</span></div>
        <div className="pill"><span>2. Rider picks it up</span></div>
        <div className="pill okk"><span>3. You collect and eat</span><Check className="size-4" /></div>
      </div>
    </>
  );
}

export default function LandingPage() {
  usePageTitle("ChopBox | Chale, you chop?");

  const [theme, toggleTheme] = useLandingTheme();
  const { dishes, isLoading } = usePublicMenu();
  const [pickedIds, setPickedIds] = useState([]);
  const [amount, setAmount] = useState(300);
  const [step, setStep] = useState(0);
  const rowRef = useRef(null);

  const studentUrl = getPortalUrl("student");
  const studentAuthUrl = `${studentUrl}/auth`;
  const vendorUrl = getPortalUrl("vendor");
  const riderUrl = getPortalUrl("rider");

  const isDark = theme === "dark";
  const picked = dishes.filter((dish) => pickedIds.includes(dish.id));
  const pickedTotal = picked.reduce((sum, dish) => sum + dish.price, 0);
  const left = amount - pickedTotal;
  const cheapest = dishes.reduce(
    (best, dish) => (!best || dish.price < best.price ? dish : best),
    null,
  );
  const plates = cheapest ? Math.floor(amount / cheapest.price) : 0;
  const heroDishes = dishes.filter((dish) => dish.imageUrl).slice(0, 2);

  let order = null;
  if (picked.length > 1) {
    order = { label: `${picked.length} dishes`, total: pickedTotal };
  } else if (picked[0] ?? dishes[0]) {
    const dish = picked[0] ?? dishes[0];
    order = { label: dish.name, total: dish.price };
  }

  const toggleDish = (id) => {
    setPickedIds((current) => (
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id]
    ));
  };

  const slide = (direction) => {
    const row = rowRef.current;
    if (!row) return;

    const cardWidth = row.querySelector(".food")?.offsetWidth ?? 300;
    const end = row.scrollWidth - row.clientWidth;
    let target = row.scrollLeft + direction * (cardWidth + 16);

    // Past either end, wrap around so the arrows always do something.
    if (direction > 0 && row.scrollLeft >= end - 8) target = 0;
    if (direction < 0 && row.scrollLeft <= 8) target = end;

    row.scrollTo({ left: target, behavior: "smooth" });
  };

  return (
    <div className="cbx-landing" data-theme={theme}>
      <header className="topbar">
        <div className="bar">
          <a className="logo" href="/">ChopBox</a>
          <nav className="links" aria-label="Main">
            <a href="#food">What's cooking</a>
            <a href="#how">How it works</a>
            <a href="#vendors">Partner with us</a>
          </nav>
          <div className="acts">
            <a className="vend" href={vendorUrl}>Vendor login</a>
            <a className="btn pri" href={studentUrl}>Student sign in</a>
            <button
              type="button"
              className="round"
              aria-label={isDark ? "Switch to day mode" : "Switch to night mode"}
              onClick={toggleTheme}
            >
              {isDark ? <Sun /> : <Moon />}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="hero band">
          <div className="wrap">
            <div>
              <span className="badge">Campus food at UCC</span>
              <h1>Chale, you chop?</h1>
              <p className="lead">Lock your food money. Spend it with any kitchen on ChopBox.</p>
              <div className="cta">
                <a className="btn pri" href={studentAuthUrl}>Start chopping</a>
                <a className="btn ghost" href="#food">See what's cooking</a>
              </div>
              <p className="small">For students at the University of Cape Coast. Pay with mobile money.</p>
            </div>

            <div className="plates">
              {["a", "b"].map((slot, index) => {
                const dish = heroDishes[index];
                return (
                  <div key={slot} className={`plate plate-${slot}`}>
                    {dish ? <img src={dish.imageUrl} alt={dish.name} /> : <span />}
                  </div>
                );
              })}
              {heroDishes.map((dish, index) => (
                <div key={dish.id} className={`tag tag-${index === 0 ? "a" : "b"}`}>
                  <b>{dish.name} · {formatMc(dish.price)}</b>
                  {dish.kitchen}
                </div>
              ))}
              <div className="tag tag-lock">
                <b><i />{formatMc(amount)} locked</b>
                Only for food
              </div>
            </div>
          </div>
        </section>

        <section className="band" id="food">
          <div className="wrap">
            <div className="sect-h">
              <div>
                <h2>What's cooking on campus</h2>
                <p>Prices are in Meal Credits. <b>1 MC = 1 GHS.</b></p>
              </div>
              <div className="arrows">
                <button type="button" className="round" aria-label="Previous cards" onClick={() => slide(-1)}>
                  <ArrowLeft />
                </button>
                <button type="button" className="round" aria-label="Next cards" onClick={() => slide(1)}>
                  <ArrowRight />
                </button>
              </div>
            </div>

            {/* Remount once loaded: scroll snapping would otherwise stay on the card that was first. */}
            <div
              key={isLoading ? "loading" : "ready"}
              className="row"
              ref={rowRef}
              tabIndex={0}
              role="region"
              aria-label="Dishes"
              aria-busy={isLoading}
            >
              {isLoading ? <div className="food blank" aria-hidden="true"><div className="pic" /></div> : null}
              {dishes.map((dish) => (
                <DishCard
                  key={dish.id}
                  dish={dish}
                  isPicked={pickedIds.includes(dish.id)}
                  onToggle={() => toggleDish(dish.id)}
                />
              ))}
              <LinkCard
                icon={Utensils}
                title="See the menu in the app"
                text="Sign in to see which kitchens are open and order."
                href={studentAuthUrl}
                label="Open the app"
              />
              <LinkCard
                icon={Store}
                title="Your dish here"
                text="Cook on campus? Put your menu in front of students."
                href={vendorUrl}
                label="Partner with us"
              />
            </div>
          </div>
        </section>

        <section className="how band" id="how">
          <div className="wrap">
            <div>
              <h2>Three steps, then you eat</h2>
              <div className="steps">
                {STEPS.map(({ title, text, icon: Icon }, index) => (
                  <button
                    key={title}
                    type="button"
                    className="step"
                    aria-pressed={step === index}
                    onClick={() => setStep(index)}
                  >
                    <span className="ic"><Icon className="size-6" /></span>
                    <span><b>{title}</b><small>{text}</small></span>
                  </button>
                ))}
              </div>
              <div className="lockbox">
                <label htmlFor="landing-amount">How much food money will you lock?</label>
                <input
                  id="landing-amount"
                  type="range"
                  min="50"
                  max="600"
                  step="10"
                  value={amount}
                  aria-valuetext={formatMc(amount)}
                  onChange={(event) => setAmount(Number(event.target.value))}
                />
                <div>
                  <b>{formatMc(amount)}</b>
                  <span>costs GH₵ {amount}</span>
                  {plates > 0 ? (
                    <span>
                      {plates} {plates === 1 ? "plate" : "plates"} of {cheapest.name} at {formatMc(cheapest.price)}
                    </span>
                  ) : null}
                </div>
              </div>
            </div>

            <div>
              <div className="phone">
                <div className="screen">
                  <PhoneScreen step={step} amount={amount} order={order} onStep={setStep} />
                </div>
              </div>
              <p className="caption">Example only. The app looks a little different.</p>
            </div>
          </div>
        </section>

        <section className="band">
          <div className="wrap">
            <h2>Your food money, your choice</h2>
            <div className="perks">
              {PERKS.map((perk) => (
                <div key={perk.title} className="perk">
                  <h3>{perk.title}</h3>
                  <p>{perk.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="vendor band" id="vendors">
          <div className="wrap">
            <div>
              <h2>Cook on campus? Partner with us</h2>
              <p>
                Get orders from students who have money set aside for food. List your menu, take
                orders on your phone and hand them to our riders. We approve every kitchen before it
                goes live.
              </p>
            </div>
            <a className="btn inv" href={vendorUrl}>Partner with us</a>
          </div>
        </section>
      </main>

      <footer>
        <div className="wrap">
          <span><span className="logo">ChopBox</span>&nbsp; University of Cape Coast</span>
          <nav aria-label="Footer">
            <a href={studentUrl}>Students</a>
            <a href={vendorUrl}>Vendors</a>
            <a href={riderUrl}>Riders</a>
            <a href={`${studentUrl}/terms`}>Terms</a>
          </nav>
        </div>
      </footer>

      <div className={left < 0 ? "tray over" : "tray"}>
        <p aria-live="polite">
          {picked.length > 0 ? (
            <>
              <b>{picked.length} {picked.length === 1 ? "dish" : "dishes"} · {formatMc(pickedTotal)}</b>
              {left >= 0
                ? `${formatMc(left)} left of ${formatMc(amount)}`
                : `${formatMc(-left)} over your ${formatMc(amount)}`}
            </>
          ) : (
            <>
              <b>{formatMc(amount)} for food</b>
              Tap + on a dish
            </>
          )}
        </p>
        <a className="btn inv" href={studentAuthUrl}>Start chopping</a>
      </div>
    </div>
  );
}
