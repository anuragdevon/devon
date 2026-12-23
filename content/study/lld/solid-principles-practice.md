---
title: "SOLID principles: refactoring drills"
subtitle: "Name the smell, fix it, survive the next requirement."
description: "Eleven refactoring drills in Java: two for each SOLID principle, then a messy order processor that breaks all five, with the pitfalls and follow-ups to say out loud."
date: 2026-12-23
track: lld
weight: 3
---

Each drill starts from bad code. As in a real code review or an LLD round, name the principle it breaks and the concrete pain it causes, refactor it, then show what changes when a new requirement arrives. Try each one before reading the refactor. If the building blocks feel shaky, start with the [OOP problems](/study/lld/oop-concepts-practice/).

> [!TIP] The short version
> - **Name the pain, not just the letter:** "finance and design both edit this class" beats "it violates SRP".
> - **S and D do most of the daily work:** small focused classes with injected dependencies are testable.
> - **An override that throws "not supported"** is the loudest Liskov smell.
> - **Don't over-apply it:** abstract where change is real or likely.

## SOLID at a glance

| Letter | Principle | One-line test | Smell that gives it away |
|---|---|---|---|
| **S** | Single Responsibility | "This class has one reason to change" (one actor or stakeholder asks for its changes) | Class name with "And"/"Manager"/"Util"; methods touching DB, formatting and business rules together |
| **O** | Open/Closed | "I can add a new variant without editing existing code" | `if/else` or `switch` on a type that grows every sprint |
| **L** | Liskov Substitution | "Any subtype can replace its parent and callers still work" | Overrides that throw `UnsupportedOperationException`, or `instanceof` checks in callers |
| **I** | Interface Segregation | "No implementer is forced to write methods it doesn't need" | Empty method bodies, or "not supported" stubs |
| **D** | Dependency Inversion | "High-level policy depends on abstractions; details are injected" | `new MySqlRepo()` or `new SmtpClient()` inside business logic; can't unit test without a real DB |

| Drill | Principle | Scenario |
|---|---|---|
| S1, S2 | Single Responsibility | Invoice service; user registration |
| O1, O2 | Open/Closed | Discount calculator; delivery fee rules |
| L1, L2 | Liskov Substitution | Rectangle and square; birds; read-only lists |
| I1, I2 | Interface Segregation | Multi-function printer; restaurant partner API |
| D1, D2 | Dependency Inversion | Order service with a database; notifications |
| C1 | All five | A messy `OrderProcessor` |

## S: Single responsibility

### S1. Invoice service

**Bad code:**

```java
public class InvoiceService {
    public void process(Order order) {
        // 1. business rule: calculate total with tax
        double total = 0;
        for (Item i : order.items()) total += i.price() * i.qty();
        total = total * 1.18;

        // 2. presentation: build the PDF text
        String pdf = "INVOICE\nOrder: " + order.id() + "\nTotal: " + total;

        // 3. persistence: save to the database
        Connection c = DriverManager.getConnection("jdbc:mysql://...");
        c.createStatement().execute("INSERT INTO invoices VALUES ('" + order.id() + "', " + total + ")");

        // 4. communication: email the customer
        new SmtpClient("smtp.host").send(order.email(), "Your invoice", pdf);
    }
}
```

**Spot it:** four reasons to change, owned by four different people:
- Finance changes the tax rule.
- Design changes the invoice layout.
- The platform team moves from MySQL to Postgres.
- Marketing wants WhatsApp instead of email.

Each change risks breaking the other three, and you can't unit test the tax maths without a DB and an SMTP server. (Bonus findings: SQL injection, `double` for money, a hard-coded 18%.)

**Refactor:**

```java
public class InvoiceCalculator {                         // reason to change: tax and pricing rules
    private final BigDecimal taxRate;
    public InvoiceCalculator(BigDecimal taxRate) { this.taxRate = taxRate; }
    public Invoice calculate(Order order) {
        BigDecimal subtotal = order.items().stream()
            .map(i -> i.price().multiply(BigDecimal.valueOf(i.qty())))
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal tax = subtotal.multiply(taxRate);
        return new Invoice(order.id(), subtotal, tax, subtotal.add(tax));
    }
}

public class InvoiceRenderer {                           // reason to change: layout
    public String toText(Invoice inv) { return "INVOICE\nOrder: " + inv.orderId() + "\nTotal: " + inv.total(); }
}

public interface InvoiceRepository { void save(Invoice inv); }          // reason to change: storage
public interface CustomerNotifier { void send(String to, String subject, String body); }  // channel

public class InvoiceService {                            // only orchestrates the steps
    private final InvoiceCalculator calculator;
    private final InvoiceRenderer renderer;
    private final InvoiceRepository repository;
    private final CustomerNotifier notifier;

    public InvoiceService(InvoiceCalculator c, InvoiceRenderer r, InvoiceRepository repo, CustomerNotifier n) {
        this.calculator = c; this.renderer = r; this.repository = repo; this.notifier = n;
    }

    public Invoice process(Order order) {
        Invoice inv = calculator.calculate(order);
        repository.save(inv);
        notifier.send(order.email(), "Your invoice", renderer.toText(inv));
        return inv;
    }
}

record Invoice(String orderId, BigDecimal subtotal, BigDecimal tax, BigDecimal total) {}
```

**Payoff:** a tax change touches only `InvoiceCalculator`, which you can test with plain objects. WhatsApp is a new `CustomerNotifier`.

> [!WARNING] Pitfall to mention
> SRP doesn't mean "one method per class". Splitting until every class has 3 lines is as bad as a god class. Group by **reason to change**.

### S2. User registration

**Bad code:**

```java
public class UserService {
    public void register(String email, String password) {
        if (!email.matches("^[\\w.+-]+@[\\w-]+\\.[\\w.]+$")) throw new IllegalArgumentException("bad email");
        if (password.length() < 8) throw new IllegalArgumentException("weak password");
        String hash = md5(password);
        db.insert("users", email, hash);
        log.write("/var/log/app.log", "registered " + email);
        mailer.send(email, "Welcome!");
    }
    private String md5(String s) { /* ... */ }
}
```

**Your task:** list the responsibilities, then split them.

**Answer:**

| Responsibility | New home |
|---|---|
| Input validation rules | `RegistrationValidator` |
| Password hashing (and fix: MD5 is broken, use bcrypt or Argon2) | `PasswordHasher` interface, `BcryptHasher` |
| Storing users | `UserRepository` |
| Welcome email | `WelcomeNotifier` (or publish a `UserRegistered` event that a listener handles) |
| Logging | Use the logging framework (SLF4J), don't hand-roll file writes |

```java
public class UserService {
    private final RegistrationValidator validator;
    private final PasswordHasher hasher;
    private final UserRepository users;
    private final EventPublisher events;

    // constructor injection omitted for brevity

    public User register(String email, String password) {
        validator.validate(email, password);
        User user = users.save(new User(email, hasher.hash(password)));
        events.publish(new UserRegistered(user.id(), email));     // welcome email, analytics, etc. subscribe
        return user;
    }
}
```

**Why an event:** tomorrow someone wants "give a ₹100 coupon on signup". With an event, that is a new listener; `UserService` doesn't change (SRP and OCP together).

## O: Open/closed

### O1. Discount calculator

**Bad code:**

```java
public class DiscountCalculator {
    public BigDecimal discount(Order order, String customerType) {
        if (customerType.equals("REGULAR")) return BigDecimal.ZERO;
        else if (customerType.equals("GOLD")) return order.total().multiply(new BigDecimal("0.10"));
        else if (customerType.equals("PLATINUM")) return order.total().multiply(new BigDecimal("0.20"));
        else if (customerType.equals("EMPLOYEE")) return order.total().multiply(new BigDecimal("0.30"));
        // every new tier = edit this method, retest every branch, risk breaking GOLD
        throw new IllegalArgumentException("unknown type");
    }
}
```

**Spot it:** the class must be **modified** for every new tier. The `if` chain also appears in other places (benefits, delivery fee), so a new tier means a hunt across the codebase.

**Refactor (Strategy plus a registry):**

```java
public interface DiscountPolicy {
    BigDecimal discountFor(Order order);
}

public class PercentageDiscount implements DiscountPolicy {
    private final BigDecimal pct;
    public PercentageDiscount(String pct) { this.pct = new BigDecimal(pct); }
    public BigDecimal discountFor(Order o) { return o.total().multiply(pct); }
}

public class NoDiscount implements DiscountPolicy {
    public BigDecimal discountFor(Order o) { return BigDecimal.ZERO; }
}

public class DiscountCalculator {                        // closed for modification
    private final Map<CustomerTier, DiscountPolicy> policies;
    public DiscountCalculator(Map<CustomerTier, DiscountPolicy> policies) { this.policies = Map.copyOf(policies); }
    public BigDecimal discount(Order order, CustomerTier tier) {
        return policies.getOrDefault(tier, new NoDiscount()).discountFor(order);
    }
}

// Wiring (config or DI container): open for extension
var calc = new DiscountCalculator(Map.of(
    CustomerTier.GOLD, new PercentageDiscount("0.10"),
    CustomerTier.PLATINUM, new PercentageDiscount("0.20"),
    CustomerTier.EMPLOYEE, new PercentageDiscount("0.30")));
```

**New requirement:** "Festive tier: flat ₹150 off orders above ₹999." Add `FlatDiscountAboveThreshold implements DiscountPolicy` and one map entry. `DiscountCalculator` is untouched and its tests still pass.

> [!WARNING] Pitfall to mention
> Don't pre-abstract everything. Apply OCP where change is **likely** or has **already happened twice**. A `switch` over a fixed set (days of the week) is fine.

### O2. Delivery fee rules

**Problem:** delivery fee = base fee by distance, + surge when it rains, + a small-order fee under ₹149, − a free-delivery perk for members. Product adds a new rule every few weeks ("late-night fee", "long-distance fee").

**Bad shape:** one 200-line `calculateFee()` with nested `if`s that every team edits.

**Refactor (a list of rules, Chain/Composite style):**

```java
public interface FeeRule {
    BigDecimal apply(FeeContext ctx, BigDecimal feeSoFar);
}

public class DistanceBaseFee implements FeeRule {
    public BigDecimal apply(FeeContext c, BigDecimal fee) {
        return fee.add(c.distanceKm() <= 3 ? new BigDecimal("25") : new BigDecimal("25").add(BigDecimal.valueOf((c.distanceKm() - 3) * 8)));
    }
}
public class RainSurge implements FeeRule {
    public BigDecimal apply(FeeContext c, BigDecimal fee) { return c.isRaining() ? fee.add(new BigDecimal("20")) : fee; }
}
public class SmallOrderFee implements FeeRule {
    public BigDecimal apply(FeeContext c, BigDecimal fee) {
        return c.cartValue().compareTo(new BigDecimal("149")) < 0 ? fee.add(new BigDecimal("15")) : fee;
    }
}
public class MemberFreeDelivery implements FeeRule {     // order matters: runs last
    public BigDecimal apply(FeeContext c, BigDecimal fee) { return c.isMember() ? BigDecimal.ZERO : fee; }
}

public class DeliveryFeeCalculator {
    private final List<FeeRule> rules;                   // ordered
    public DeliveryFeeCalculator(List<FeeRule> rules) { this.rules = List.copyOf(rules); }
    public BigDecimal fee(FeeContext ctx) {
        BigDecimal fee = BigDecimal.ZERO;
        for (FeeRule r : rules) fee = r.apply(ctx, fee);
        return fee.max(BigDecimal.ZERO);
    }
}

record FeeContext(double distanceKm, boolean isRaining, BigDecimal cartValue, boolean isMember, LocalTime time) {}
```

**New requirement:** "Late-night fee ₹30 after 11 PM." Write `LateNightFee`, insert it before `MemberFreeDelivery`. Each rule is tested alone with a hand-built `FeeContext`.

**Discussion point:** rule order is now a hidden dependency. Make it explicit (a `priority()` method, or order defined in one config place) and add a test for the full chain.

## L: Liskov substitution

### L1. Rectangle and square (the classic)

**Bad code:**

```java
class Rectangle {
    protected int width, height;
    void setWidth(int w) { width = w; }
    void setHeight(int h) { height = h; }
    int area() { return width * height; }
}

class Square extends Rectangle {                         // "a square IS a rectangle" in maths...
    @Override void setWidth(int w) { width = w; height = w; }
    @Override void setHeight(int h) { width = h; height = h; }
}

// A caller written against Rectangle
void resize(Rectangle r) {
    r.setWidth(5);
    r.setHeight(4);
    assert r.area() == 20;                               // fails for Square: area is 16
}
```

**Spot it:** `Square` compiles fine but **changes the behaviour callers rely on** (setting the width doesn't touch the height). Substituting a `Square` silently breaks `resize`. The is-a relationship in maths isn't is-a in **behaviour**.

**Refactor (options):**

```java
// Option 1: immutable shapes, no setters, so there is no contract to break
interface Shape { int area(); }
record Rect(int width, int height) implements Shape { public int area() { return width * height; } }
record Square(int side) implements Shape { public int area() { return side * side; } }

// Option 2: if resizing is needed, return a new object
record Rect(int width, int height) implements Shape {
    Rect withWidth(int w) { return new Rect(w, height); }
    public int area() { return width * height; }
}
```

**LSP rules to say out loud (design by contract):** a subtype may not
- strengthen preconditions (accept less input than the parent),
- weaken postconditions (promise less than the parent),
- break the parent's invariants,
- throw new exceptions callers don't expect.

### L2. Birds that can't fly, and read-only lists

**Bad code:**

```java
class Bird { void fly() { /* flap */ } }
class Penguin extends Bird {
    @Override void fly() { throw new UnsupportedOperationException("Penguins can't fly"); }
}

void migrate(List<Bird> flock) { flock.forEach(Bird::fly); }   // crashes on a penguin
```

**Spot it:** a method that throws "not supported" in a subclass is the loudest LSP smell. The usual "fix" of `if (!(b instanceof Penguin)) b.fly()` in callers makes it worse: every caller now has to know about every subtype (OCP breaks too).

**Refactor:** model the capability separately (same idea as P6 in the [OOP problems](/study/lld/oop-concepts-practice/)).

```java
abstract class Bird { abstract String name(); }
interface Flyer { void fly(); }
class Sparrow extends Bird implements Flyer { String name() { return "Sparrow"; } public void fly() { } }
class Penguin extends Bird { String name() { return "Penguin"; } }

void migrate(List<? extends Flyer> flyers) { flyers.forEach(Flyer::fly); }   // the type system prevents the bug
```

**Real-world twist (good to mention):** `List.of(...)` and `Collections.unmodifiableList(...)` return a `List` whose `add` throws `UnsupportedOperationException`. That is a known LSP compromise in the JDK. The trade-off was one `List` type over separate `ReadOnlyList`/`MutableList` types (Kotlin chose the split). Showing that you know the trade-off is an SDE2 signal.

## I: Interface segregation

### I1. Multi-function printer

**Bad code:**

```java
interface Machine {
    void print(Document d);
    void scan(Document d);
    void fax(Document d);
    void staple(Document d);
}

class BasicPrinter implements Machine {
    public void print(Document d) { /* works */ }
    public void scan(Document d) { throw new UnsupportedOperationException(); }
    public void fax(Document d) { throw new UnsupportedOperationException(); }
    public void staple(Document d) { }                   // silently does nothing: even worse
}
```

**Spot it:** `BasicPrinter` is forced to depend on methods it can't support. Every change to `fax()`'s signature recompiles and retests `BasicPrinter`. Callers can't tell from the type what a machine really does. (It also leads straight to LSP violations.)

**Refactor (role interfaces):**

```java
interface Printer { void print(Document d); }
interface Scanner { void scan(Document d); }
interface Fax { void fax(Document d); }

class BasicPrinter implements Printer {
    public void print(Document d) { }
}
class OfficeMachine implements Printer, Scanner, Fax {
    public void print(Document d) { } public void scan(Document d) { } public void fax(Document d) { }
}

// Clients ask only for what they use
class PrintQueue {
    private final Printer printer;                       // works with BasicPrinter or OfficeMachine
    PrintQueue(Printer p) { this.printer = p; }
}
```

### I2. Restaurant partner API (a delivery app example)

**Bad code:**

```java
interface RestaurantPartner {
    Menu getMenu();
    void acceptOrder(Order o);
    void markFoodReady(String orderId);
    void updateTableReservations(List<Table> tables);    // only dine-in restaurants
    void syncInventory(Map<String, Integer> stock);      // only cloud kitchens with stock systems
    Report monthlyPayoutReport();                        // only the finance dashboard needs this
}
```

**Your task:** a cloud kitchen with no tables and a small café with no inventory system both have to implement everything. Split it.

**Answer:** split by **client** (who calls it), not by implementer.

```java
interface OrderReceiver {                                // used by the order pipeline
    void acceptOrder(Order o);
    void markFoodReady(String orderId);
}
interface MenuProvider { Menu getMenu(); }               // used by the catalogue service
interface InventorySync { void syncInventory(Map<String, Integer> stock); }      // optional capability
interface DineInReservations { void updateTableReservations(List<Table> t); }    // optional capability
interface PayoutReporting { Report monthlyPayoutReport(); }                       // finance only

class CloudKitchen implements OrderReceiver, MenuProvider, InventorySync, PayoutReporting { /* ... */ }
class SmallCafe implements OrderReceiver, MenuProvider, PayoutReporting { /* ... */ }
```

> "Fat interfaces are usually a sign that several clients share one contract. I split them so each client depends only on the methods it calls; a class can still implement several."

## D: Dependency inversion

### D1. Order service tied to MySQL

**Bad code:**

```java
public class OrderService {
    private final MySqlOrderRepository repo = new MySqlOrderRepository();   // concrete, created inside
    private final RazorpayClient payments = new RazorpayClient("live_key_123"); // a secret in code, too

    public void placeOrder(Order o) {
        payments.charge(o.customerId(), o.total());
        repo.insert(o);
    }
}
```

**Spot it:**
- The **high-level policy** (how an order is placed) depends on **low-level details** (MySQL, Razorpay).
- You can't unit test `placeOrder` without a real database and a real payment call.
- Switching the payment provider means editing business logic.

**Refactor (depend on abstractions, inject details):**

```java
// Abstractions are owned by the domain (high-level) layer
public interface OrderRepository { void save(Order o); Optional<Order> find(String id); }
public interface PaymentGateway { PaymentResult charge(String customerId, Money amount); }

public class OrderService {
    private final OrderRepository repo;
    private final PaymentGateway payments;

    public OrderService(OrderRepository repo, PaymentGateway payments) {   // constructor injection
        this.repo = repo; this.payments = payments;
    }

    public void placeOrder(Order o) {
        PaymentResult r = payments.charge(o.customerId(), o.total());
        if (!r.ok()) throw new PaymentFailedException(r.reason());
        repo.save(o);
    }
}

// Low-level details implement the domain's interfaces
public class MySqlOrderRepository implements OrderRepository { /* JDBC/JPA */ }
public class RazorpayGateway implements PaymentGateway { /* key read from config/secret manager */ }
```

**Unit test, no DB or network:**

```java
@Test void failedPaymentDoesNotSaveOrder() {
    var repo = new InMemoryOrderRepository();
    PaymentGateway declined = (c, amt) -> PaymentResult.failure("card declined");
    var service = new OrderService(repo, declined);

    assertThrows(PaymentFailedException.class, () -> service.placeOrder(sampleOrder()));
    assertTrue(repo.find("o1").isEmpty());
}
```

**Key points to say:**
- "Inversion" means the **interface belongs to the high-level module**. The arrow in the diagram points from the MySQL class **up** to the domain interface, not from the domain down to MySQL.
- DIP (principle) vs DI (technique: pass dependencies in) vs IoC container (Spring wiring them for you). You can do DIP with no framework at all.

```text
OrderService          --> OrderRepository   (interface, owned by the domain)
OrderService          --> PaymentGateway    (interface, owned by the domain)
MySqlOrderRepository  ..|> OrderRepository
RazorpayGateway       ..|> PaymentGateway
```

### D2. Notification sender

**Bad code:**

```java
public class OrderStatusNotifier {
    public void notify(Order o) {
        EmailSender email = new EmailSender();
        email.send(o.customerEmail(), "Order " + o.status());
        if (o.customerHasApp()) {
            FcmPushSender push = new FcmPushSender();
            push.send(o.deviceToken(), "Order " + o.status());
        }
    }
}
```

**Your task:** refactor so that (a) the notifier is testable, (b) adding SMS doesn't touch `OrderStatusNotifier`, and (c) each channel decides whether it applies.

**Answer:**

```java
public interface NotificationChannel {
    boolean supports(Customer c);
    void send(Customer c, String message);
}

public class EmailChannel implements NotificationChannel {
    public boolean supports(Customer c) { return c.email() != null; }
    public void send(Customer c, String m) { /* SMTP / SES */ }
}
public class PushChannel implements NotificationChannel {
    public boolean supports(Customer c) { return c.deviceToken() != null; }
    public void send(Customer c, String m) { /* FCM */ }
}

public class OrderStatusNotifier {
    private final List<NotificationChannel> channels;    // injected
    public OrderStatusNotifier(List<NotificationChannel> channels) { this.channels = List.copyOf(channels); }
    public void notify(Order o) {
        String msg = "Order " + o.id() + " is " + o.status();
        channels.stream().filter(ch -> ch.supports(o.customer())).forEach(ch -> ch.send(o.customer(), msg));
    }
}
```

This one drill uses D (inject abstractions), O (new channel = new class) and S (each channel knows only its transport). Principles reinforce each other; say that.

## C1. Capstone: refactor a messy OrderProcessor

**Bad code (find at least 6 problems before reading on):**

```java
public class OrderProcessor {
    public void process(Order order, String paymentType) {
        // validate
        if (order.items().isEmpty()) throw new RuntimeException("empty");

        // price
        double total = 0;
        for (Item i : order.items()) total += i.price() * i.qty();
        if (order.coupon() != null && order.coupon().equals("FIRST50")) total = total * 0.5;
        else if (order.coupon() != null && order.coupon().equals("FLAT100")) total = total - 100;

        // pay
        if (paymentType.equals("UPI")) new UpiClient().collect(order.vpa(), total);
        else if (paymentType.equals("CARD")) new CardClient().charge(order.cardToken(), total);
        else if (paymentType.equals("COD")) { /* nothing */ }

        // save
        new MySqlDb().execute("INSERT INTO orders ...");

        // notify
        new SmsSender().send(order.phone(), "Order placed: " + total);
    }
}

class CodPayment extends OnlinePayment {
    @Override void refund() { throw new UnsupportedOperationException(); }   // cash can't be auto-refunded
}
```

**Findings:**

| # | Problem | Principle |
|---|---|---|
| 1 | One method validates, prices, pays, saves and notifies | **S** |
| 2 | Coupon `if/else` grows with every campaign | **O** |
| 3 | Payment `if/else` on a string grows with every method | **O** |
| 4 | `CodPayment extends OnlinePayment` and throws on `refund()` | **L** |
| 5 | If `OnlinePayment` has `refund`, `saveCard`, `retry3DS`, COD is forced to stub them | **I** |
| 6 | `new UpiClient()`, `new MySqlDb()`, `new SmsSender()` inside the logic | **D** |
| 7 | `double` for money, raw `RuntimeException`, magic strings | general hygiene |

**Refactored design:**

```text
OrderProcessor
  process(Order, PaymentMethod): PlacedOrder
  --> OrderValidator
  --> PriceCalculator --> CouponRegistry --> Coupon
  --> OrderRepository   (interface)
  --> OrderEvents       (interface)

Coupon         (interface)  apply(Money): Money
PaymentMethod  (interface)  pay(Order, Money): PaymentResult
Refundable     (interface)  refund(paymentRef)

UpiPayment      ..|> PaymentMethod, Refundable
CardPayment     ..|> PaymentMethod, Refundable
CashOnDelivery  ..|> PaymentMethod
```

```java
public interface Coupon { Money apply(Money total); }                     // O: new campaign = new class
public record PercentOff(BigDecimal pct) implements Coupon {
    public Money apply(Money t) { return t.minus(t.times(pct)); }
}
public record FlatOff(Money amount) implements Coupon {
    public Money apply(Money t) { return t.minus(amount).atLeastZero(); }
}

public interface PaymentMethod { PaymentResult pay(Order o, Money amount); }   // L + I: small contract
public interface Refundable { void refund(String paymentRef); }                // only for those that can

public class UpiPayment implements PaymentMethod, Refundable { /* ... */ }
public class CashOnDelivery implements PaymentMethod {                        // no refund() to fake
    public PaymentResult pay(Order o, Money amt) { return PaymentResult.pending("COD"); }
}

public class PriceCalculator {                                                // S: pricing only
    private final CouponRegistry coupons;
    public PriceCalculator(CouponRegistry coupons) { this.coupons = coupons; }
    public Money total(Order o) {
        Money subtotal = o.items().stream().map(Item::lineTotal).reduce(Money.ZERO_INR, Money::plus);
        return o.couponCode().flatMap(coupons::find).map(c -> c.apply(subtotal)).orElse(subtotal);
    }
}

public class OrderProcessor {                                                 // S: orchestration only
    private final OrderValidator validator;
    private final PriceCalculator pricing;
    private final OrderRepository orders;                                     // D: abstractions injected
    private final OrderEvents events;

    public OrderProcessor(OrderValidator v, PriceCalculator p, OrderRepository r, OrderEvents e) {
        this.validator = v; this.pricing = p; this.orders = r; this.events = e;
    }

    public PlacedOrder process(Order order, PaymentMethod payment) {
        validator.validate(order);
        Money total = pricing.total(order);
        PaymentResult result = payment.pay(order, total);
        if (result.failed()) throw new PaymentFailedException(result.reason());
        PlacedOrder placed = orders.save(order.placed(total, result.reference()));
        events.orderPlaced(placed);                                           // SMS, push, analytics subscribe
        return placed;
    }
}
```

**Then answer these extension questions (the real test):**

| New requirement | What changes |
|---|---|
| Add "Pay Later" | New `PayLaterPayment implements PaymentMethod, Refundable` |
| New coupon "Buy 1 Get 1 on drinks" | New `Coupon` implementation; it may need the order, so change the signature to `apply(Order, Money)` once, then never again |
| Send WhatsApp instead of SMS | New listener on `OrderEvents` |
| Move from MySQL to DynamoDB | New `OrderRepository` implementation, wired in config |
| Refund all prepaid orders when a restaurant cancels | `if (payment instanceof Refundable r) r.refund(ref)`, or keep a separate `List<Refundable>` lookup. Discuss which is cleaner |

## Quick-fire SOLID questions

| Question | Short answer |
|---|---|
| Which principle matters most day to day? | Usually S and D: small focused classes with injected dependencies are what make code testable. O, L and I follow from them |
| How do SOLID and design patterns relate? | Patterns are ready-made ways to satisfy the principles: Strategy and Decorator for O, role interfaces for I, factories and DI for D |
| Can SOLID be overdone? | Yes: interfaces with one implementation "just in case", or 15 tiny classes for a 30-line feature. Apply where change is real or likely (YAGNI) |
| SRP: "one thing" or "one reason to change"? | One reason to change, meaning one actor or stakeholder. "One thing" leads to over-splitting |
| How do you spot an LSP violation in review? | `UnsupportedOperationException` overrides, `instanceof` checks on subtypes, overrides that ignore the parent's contract, tests that pass for the parent but fail for the child |
| Is DIP the same as dependency injection? | No. DIP is the principle (depend on abstractions owned by the high-level code). DI is one technique to achieve it. Spring is a container that automates DI |
| Is a `switch` statement always an OCP violation? | No. It is fine for closed sets (enum of days) or a single factory that maps input to a type. It is a smell when the same switch is copied in many places and grows |
| How do you apply SOLID to an existing legacy class? | Add characterisation tests first, extract one responsibility at a time behind an interface, inject it, and ship in small PRs |

## Practice plan

1. **Day 1:** [OOP problems](/study/lld/oop-concepts-practice/) P1 to P5. **Day 2:** OOP P6 to P10.
2. **Day 3:** SOLID S1 to O2. **Day 4:** L1 to D2.
3. **Day 5:** C1 from scratch in 30 minutes, then explain each change out loud as if in a code review.
4. Then move on to the full designs ([Parking lot](/study/lld/parking-lot/) onward) and, in each one, point out where each SOLID principle shows up.
