---
title: "OOP concepts: practice problems"
subtitle: "One small problem per concept, in Java."
description: "Ten short problems that each isolate one object-oriented idea, from encapsulation to value objects, ending with a mini library system that uses them all."
date: 2026-12-23
track: lld
weight: 2
---

Warm-up drills before the full designs. Each problem takes 10 to 20 minutes and targets one concept, so you can see exactly what that concept buys you. Do them in order, because later problems reuse earlier ideas: read the problem, write the code yourself, then compare.

> [!TIP] The short version
> - **Encapsulation** protects an object's rules; it isn't "private fields plus getters and setters".
> - **Abstraction** lets callers depend on what something does, not how.
> - **Inheritance** is for a stable is-a. When behaviour varies or may change, prefer composition.
> - **Value objects** like `Money` are immutable and equal by value.

## Concept map

| Concept | One-line meaning | Problem |
|---------|------------------|---------|
| Class and object | A class is a blueprint; an object is one instance with its own state | P1 |
| Encapsulation | Hide state, expose behaviour, protect invariants | P1, P2 |
| Abstraction | Callers depend on *what* something does, not *how* | P3 |
| Inheritance | An is-a relationship that reuses and specialises behaviour | P4 |
| Polymorphism (runtime) | One call, different behaviour picked by the object's real type | P5 |
| Polymorphism (compile time) | Overloading: same name, different parameter lists | P5 |
| Abstract class vs interface | Shared state and code vs a pure capability contract | P6 |
| Composition over inheritance | Has-a and delegation instead of deep hierarchies | P7 |
| Association, aggregation, composition | How objects relate and who owns whose lifecycle | P8 |
| Immutability and value objects | Objects defined by their value; safe to share | P9 |
| All of the above | A mini design that uses every concept | P10 |

## P1. Bank account: class, object, encapsulation

**Problem:** Model a bank account. You can deposit, withdraw and check the balance. The balance must never go negative, and every change must be recorded in a transaction history.

**Try it first:**
- Which fields should be `private`? Should there be a `setBalance`?
- Where does the "never negative" rule live?
- Can a caller modify the history list from outside?

**Solution:**

```java
public class BankAccount {
    private final String accountId;
    private final String owner;
    private BigDecimal balance = BigDecimal.ZERO;          // private: no one outside can set it
    private final List<Transaction> history = new ArrayList<>();

    public BankAccount(String accountId, String owner) {
        this.accountId = Objects.requireNonNull(accountId);
        this.owner = Objects.requireNonNull(owner);
    }

    public void deposit(BigDecimal amount) {
        requirePositive(amount);
        balance = balance.add(amount);
        history.add(new Transaction(TxType.DEPOSIT, amount, Instant.now()));
    }

    public void withdraw(BigDecimal amount) {
        requirePositive(amount);
        if (balance.compareTo(amount) < 0) throw new InsufficientFundsException(accountId, amount);
        balance = balance.subtract(amount);
        history.add(new Transaction(TxType.WITHDRAWAL, amount, Instant.now()));
    }

    public BigDecimal getBalance() { return balance; }     // BigDecimal is immutable: safe to return

    public List<Transaction> getHistory() { return List.copyOf(history); }   // defensive copy

    private static void requirePositive(BigDecimal amount) {
        if (amount == null || amount.signum() <= 0) throw new IllegalArgumentException("amount must be > 0");
    }
}

enum TxType { DEPOSIT, WITHDRAWAL }
record Transaction(TxType type, BigDecimal amount, Instant at) {}
class InsufficientFundsException extends RuntimeException {
    InsufficientFundsException(String id, BigDecimal amt) { super("Account " + id + " cannot withdraw " + amt); }
}
```

**What this shows:**
- **Class vs object:** `BankAccount` is the blueprint; `new BankAccount("A1", "Riya")` and `new BankAccount("A2", "Dev")` are two objects with separate balances.
- **Encapsulation:** state is private, changes go only through `deposit`/`withdraw`, and those methods enforce the invariant. There is no `setBalance`, so no caller can break the rule.
- Returning `List.copyOf(history)` stops callers from adding fake transactions.

> [!WARNING] Common mistakes
> Public fields; a `setBalance` "for convenience"; using `double` for money; returning the internal list directly.

**Follow-ups:** make it thread-safe (`synchronized` methods, or a lock); add a `transfer(to, amount)` and explain lock ordering to avoid deadlock (lock the lower account id first).

## P2. Temperature sensor: validation and derived state

**Problem:** A sensor stores a temperature in Celsius. Callers want it in Celsius or Fahrenheit, and the value can't go below absolute zero (-273.15 °C).

**Try it first:** should you store both Celsius and Fahrenheit? What happens if someone sets -300?

**Solution:**

```java
public class TemperatureSensor {
    private static final double ABSOLUTE_ZERO_C = -273.15;
    private double celsius;                              // single source of truth

    public void setCelsius(double c) {
        if (c < ABSOLUTE_ZERO_C) throw new IllegalArgumentException("Below absolute zero: " + c);
        this.celsius = c;
    }
    public void setFahrenheit(double f) { setCelsius((f - 32) * 5 / 9); }   // reuse the validation

    public double getCelsius() { return celsius; }
    public double getFahrenheit() { return celsius * 9 / 5 + 32; }         // derived, never stored
}
```

**What this shows:** encapsulation is not "private fields plus getters and setters". It is **one source of truth** plus **validation at the boundary**. Storing both units would let them drift apart.

**Follow-up:** "Can you change the internal unit to Kelvin later?" Yes: no caller sees the field, so only this class changes. That is the real payoff of encapsulation.

## P3. Payment methods: abstraction

**Problem:** A checkout screen supports UPI, card and wallet. Checkout should not know how each one talks to its provider.

**Try it first:** what is the minimum contract checkout needs? Where do provider-specific details (UPI id, card number, CVV) live?

**Solution:**

```java
public interface PaymentMethod {
    PaymentResult pay(BigDecimal amount, String orderId);
}

public class UpiPayment implements PaymentMethod {
    private final String vpa;                            // detail hidden from checkout
    public UpiPayment(String vpa) { this.vpa = vpa; }
    @Override public PaymentResult pay(BigDecimal amount, String orderId) {
        // call the UPI gateway, send a collect request to vpa, poll status...
        return PaymentResult.success("UPI-" + orderId);
    }
}

public class CardPayment implements PaymentMethod {
    private final String cardToken;                      // tokenised, never the raw number
    public CardPayment(String cardToken) { this.cardToken = cardToken; }
    @Override public PaymentResult pay(BigDecimal amount, String orderId) {
        // 3-D Secure, call card network...
        return PaymentResult.success("CARD-" + orderId);
    }
}

public class Checkout {
    public Receipt complete(Cart cart, PaymentMethod method) {   // depends only on the abstraction
        PaymentResult r = method.pay(cart.total(), cart.orderId());
        if (!r.ok()) throw new PaymentFailedException(r.reason());
        return new Receipt(cart.orderId(), cart.total(), r.reference());
    }
}

record PaymentResult(boolean ok, String reference, String reason) {
    static PaymentResult success(String ref) { return new PaymentResult(true, ref, null); }
    static PaymentResult failure(String why) { return new PaymentResult(false, null, why); }
}
```

**What this shows:** abstraction hides **complexity** (how), encapsulation hides **state** (data). `Checkout` sees one method, `pay`. Adding "Pay Later" means one new class, with zero changes to `Checkout`.

> "Abstraction is about choosing the right level of detail for the caller. Encapsulation is about protecting the object's data. They work together but are not the same thing."

## P4. Employee payroll: inheritance

**Problem:** A company has full-time employees (monthly salary), contractors (hourly rate × hours) and managers (full-time salary plus a bonus per direct report). Print everyone's monthly pay.

**Try it first:** what is common to all employees? Is a manager a kind of full-time employee? What should be `abstract`?

**Solution:**

```java
public abstract class Employee {
    private final String id;
    private final String name;

    protected Employee(String id, String name) { this.id = id; this.name = name; }

    public abstract BigDecimal monthlyPay();             // every subtype must define this

    public String payslip() {                            // shared behaviour, written once
        return String.format("%s (%s): %s", name, id, monthlyPay());
    }
    public String getName() { return name; }
}

public class FullTimeEmployee extends Employee {
    private final BigDecimal salary;
    public FullTimeEmployee(String id, String name, BigDecimal salary) {
        super(id, name);                                 // parent initialises its own state
        this.salary = salary;
    }
    @Override public BigDecimal monthlyPay() { return salary; }
}

public class Contractor extends Employee {
    private final BigDecimal hourlyRate;
    private int hoursThisMonth;
    public Contractor(String id, String name, BigDecimal hourlyRate) { super(id, name); this.hourlyRate = hourlyRate; }
    public void logHours(int h) { hoursThisMonth += h; }
    @Override public BigDecimal monthlyPay() { return hourlyRate.multiply(BigDecimal.valueOf(hoursThisMonth)); }
}

public class Manager extends FullTimeEmployee {
    private static final BigDecimal BONUS_PER_REPORT = new BigDecimal("5000");
    private final List<Employee> reports = new ArrayList<>();
    public Manager(String id, String name, BigDecimal salary) { super(id, name, salary); }
    public void addReport(Employee e) { reports.add(e); }
    @Override public BigDecimal monthlyPay() {
        return super.monthlyPay().add(BONUS_PER_REPORT.multiply(BigDecimal.valueOf(reports.size())));
    }
}
```

**What this shows:**
- `abstract` forces every subtype to implement `monthlyPay`; `payslip` is reused by all.
- `super(...)` in constructors and `super.monthlyPay()` to **extend** rather than copy parent behaviour.
- A `Manager` **is-a** `FullTimeEmployee`: it passes the "is-a" test and can be used anywhere the parent is expected.

**When inheritance goes wrong:** if a contractor later becomes eligible for a bonus, or an employee changes type at runtime (contractor to full-time), the hierarchy fights you. That leads to P7 (composition) and to the Liskov principle in the [SOLID drills](/study/lld/solid-principles-practice/).

## P5. Shapes and a calculator: polymorphism

**Problem A (runtime):** Given a list of shapes (circle, rectangle, triangle), print the total area without any `if`/`instanceof`.

```java
public interface Shape { double area(); }

public record Circle(double r) implements Shape {
    public double area() { return Math.PI * r * r; }
}
public record Rectangle(double w, double h) implements Shape {
    public double area() { return w * h; }
}
public record Triangle(double base, double height) implements Shape {
    public double area() { return 0.5 * base * height; }
}

double total(List<Shape> shapes) {
    return shapes.stream().mapToDouble(Shape::area).sum();   // the JVM picks the right area() at runtime
}
```

**Problem B (compile time):** A `Calculator` should add two ints, three ints, or two doubles.

```java
class Calculator {
    int add(int a, int b) { return a + b; }
    int add(int a, int b, int c) { return a + b + c; }
    double add(double a, double b) { return a + b; }
}
```

**What this shows:**

| | Overriding (runtime) | Overloading (compile time) |
|---|---|---|
| Where | Subclass or implementer redefines a method | Same class, same name |
| Signature | Same | Different parameter list |
| Resolved | At runtime by the object's actual type (dynamic dispatch) | At compile time by the argument types |
| Example | `shape.area()` | `add(1, 2)` vs `add(1.0, 2.0)` |

**Trick question:** "Is overloading on return type allowed?" No: `int f()` and `double f()` don't compile, because the call `f()` would be ambiguous.

**Follow-up:** "Add a Square." One new class, no change to `total`. That is polymorphism enabling the Open/Closed principle.

## P6. Animals: abstract class vs interface

**Problem:** Model a duck, a penguin, a fish and an eagle. All animals have a name and can eat. Some fly, some swim, some do both.

**Try it first:** what goes in a base class? Why can't flying be a method on `Animal`?

**Solution:**

```java
public abstract class Animal {                           // shared state + shared code
    protected final String name;
    protected Animal(String name) { this.name = name; }
    public void eat() { System.out.println(name + " is eating"); }
    public abstract String sound();
}

public interface Flyable { void fly(); }                 // capabilities: mix and match
public interface Swimmable { void swim(); }

public class Duck extends Animal implements Flyable, Swimmable {
    public Duck() { super("Duck"); }
    public String sound() { return "Quack"; }
    public void fly() { System.out.println("Duck flies low"); }
    public void swim() { System.out.println("Duck paddles"); }
}

public class Penguin extends Animal implements Swimmable {   // no fly(): it simply can't
    public Penguin() { super("Penguin"); }
    public String sound() { return "Squawk"; }
    public void swim() { System.out.println("Penguin dives"); }
}

public class Eagle extends Animal implements Flyable {
    public Eagle() { super("Eagle"); }
    public String sound() { return "Screech"; }
    public void fly() { System.out.println("Eagle soars"); }
}

// Callers ask for the capability they need
void airShow(List<Flyable> flyers) { flyers.forEach(Flyable::fly); }
```

**What this shows:**

| Use an abstract class when | Use an interface when |
|---|---|
| Subtypes share **state** (fields) and code | You describe a **capability** ("can fly") |
| There's a true is-a family | Unrelated classes may share it |
| You need constructors or protected members | A class needs several of them (multiple inheritance of type) |

Java 8+ interfaces can have `default` methods, but still no instance state. That is the key difference to say out loud.

> [!WARNING] Common mistake
> Putting `fly()` on `Animal` and making `Penguin.fly()` throw. That breaks Liskov (see drill L2 in the [SOLID drills](/study/lld/solid-principles-practice/)).

## P7. Car and engine: composition over inheritance

**Problem:** A car can have a petrol, diesel or electric engine. The owner can swap a petrol engine for an electric one (a retrofit). Cars also have a music system that may or may not be present.

**Bad first attempt (inheritance explosion):**

```java
class Car {}
class PetrolCar extends Car {}
class ElectricCar extends Car {}
class PetrolCarWithMusic extends PetrolCar {}
class ElectricCarWithMusic extends ElectricCar {}
// 3 engines × 2 music options = 6 classes, and a retrofit means creating a new object
```

**Solution (composition):**

```java
public interface Engine {
    void start();
    int rangeKm();
}
public class PetrolEngine implements Engine {
    public void start() { System.out.println("Vroom"); }
    public int rangeKm() { return 600; }
}
public class ElectricEngine implements Engine {
    public void start() { System.out.println("Hum"); }
    public int rangeKm() { return 350; }
}

public class Car {
    private Engine engine;                               // has-a, can change at runtime
    private final Optional<MusicSystem> music;

    public Car(Engine engine, MusicSystem music) {
        this.engine = Objects.requireNonNull(engine);
        this.music = Optional.ofNullable(music);
    }
    public void start() {                                // delegation
        engine.start();
        music.ifPresent(MusicSystem::play);
    }
    public void retrofit(Engine newEngine) { this.engine = Objects.requireNonNull(newEngine); }
    public int range() { return engine.rangeKm(); }
}
```

**What this shows:**
- Variation lives in small, swappable parts. 3 engines + 1 optional music system = 4 classes, not 6, and the count grows by addition, not multiplication.
- Behaviour can change **at runtime** (`retrofit`). Inheritance fixes behaviour at compile time.
- This is the Strategy pattern in disguise.

> "I use inheritance for a stable is-a relationship with shared code, and composition when behaviour varies or may change. When unsure, I pick composition."

**Classic real-world example:** `java.util.Stack extends Vector` is considered a design mistake: a stack exposes `get(i)` and `add(i, x)`, which break stack semantics. A stack that **has** a list would not.

## P8. Library and orders: association, aggregation, composition

**Problem:** Model these relationships correctly and explain who owns whose lifecycle:
1. A library has books. If the library closes, the books still exist (they can move to another library).
2. A member borrows books. Neither owns the other.
3. An order has order lines. Order lines make no sense without their order.

**Solution:**

```java
// 2. Association: a "uses" link, no ownership
public class Member {
    private final String id;
    private final List<Book> borrowed = new ArrayList<>();      // refers to books it doesn't own
    public Member(String id) { this.id = id; }
    public void borrow(Book b) { borrowed.add(b); }
    public void giveBack(Book b) { borrowed.remove(b); }
}

// 1. Aggregation: has-a, but the parts live independently
public class Library {
    private final List<Book> books = new ArrayList<>();
    public void add(Book book) { books.add(book); }             // book created elsewhere, passed in
    public Book transferOut(Book b) { books.remove(b); return b; }
}

// 3. Composition: the whole creates and owns the parts
public class Order {
    private final List<OrderLine> lines = new ArrayList<>();
    public void addItem(String sku, int qty, BigDecimal price) {
        lines.add(new OrderLine(sku, qty, price));              // created inside, never shared
    }
    public BigDecimal total() {
        return lines.stream().map(OrderLine::subtotal).reduce(BigDecimal.ZERO, BigDecimal::add);
    }
    public List<OrderLine> lines() { return List.copyOf(lines); }

    public record OrderLine(String sku, int qty, BigDecimal price) {
        BigDecimal subtotal() { return price.multiply(BigDecimal.valueOf(qty)); }
    }
}
```

```text
Library o-- Book       aggregation  (hollow diamond)
Member  --> Book       association  (plain arrow)
Order   *-- OrderLine  composition  (filled diamond)
```

| Relationship | Ownership | Lifecycle | UML |
|---|---|---|---|
| Association | None | Independent | plain arrow |
| Aggregation | Weak has-a | Part outlives the whole | hollow diamond |
| Composition | Strong has-a | Part dies with the whole | filled diamond |

**Interview tip:** in LLD class diagrams, getting composition vs aggregation right tells the interviewer you have thought about who creates and deletes what.

## P9. Money: immutability and value objects

**Problem:** Write a `Money` type used across a food delivery app. Two `Money` objects with the same amount and currency must be equal. Adding INR to USD must fail.

**Solution:**

```java
public final class Money {                               // final: no subclass can add mutable state
    private final BigDecimal amount;
    private final Currency currency;

    private Money(BigDecimal amount, Currency currency) {
        this.amount = amount.setScale(2, RoundingMode.HALF_EVEN);
        this.currency = Objects.requireNonNull(currency);
    }
    public static Money of(String amount, String currencyCode) {
        return new Money(new BigDecimal(amount), Currency.getInstance(currencyCode));
    }

    public Money plus(Money other) {                     // returns a NEW object
        requireSameCurrency(other);
        return new Money(amount.add(other.amount), currency);
    }
    public Money times(int qty) { return new Money(amount.multiply(BigDecimal.valueOf(qty)), currency); }

    private void requireSameCurrency(Money o) {
        if (!currency.equals(o.currency)) throw new IllegalArgumentException("Currency mismatch");
    }

    @Override public boolean equals(Object o) {
        return o instanceof Money m && amount.equals(m.amount) && currency.equals(m.currency);
    }
    @Override public int hashCode() { return Objects.hash(amount, currency); }
    @Override public String toString() { return currency.getSymbol() + amount; }
}
```

Shorter in modern Java (but keep the validation in a compact constructor):

```java
public record Money(BigDecimal amount, Currency currency) {
    public Money {
        Objects.requireNonNull(currency);
        amount = amount.setScale(2, RoundingMode.HALF_EVEN);
    }
}
```

**What this shows:**
- **Value object:** identity is its value; equality is by fields. Compare with an **entity** like `Order`, whose identity is its id even when fields change.
- **Immutable:** all fields `final`, no setters, operations return new objects. That makes it thread-safe and safe to use as a `HashMap` key.
- Overriding `equals` **and** `hashCode` together (the contract: equal objects must have equal hash codes).

**Follow-up:** "Why is mutating a key in a HashMap dangerous?" Its hash changes, so the map looks in the wrong bucket and the entry is effectively lost.

## P10. Mini capstone: library management

**Problem:** Members borrow and return books. Regular members can hold 3 books for 14 days; premium members can hold 10 books for 30 days. Late returns cost ₹10 per day (premium: ₹5). A book has one or more physical copies.

**Try it first (15 to 20 minutes):** list entities, mark which concept each decision uses, then code `borrow` and `returnCopy`.

**Solution:**

```java
// Value objects (P9)
record Isbn(String value) {}

// Composition (P8): a Book owns its copies
public class Book {
    private final Isbn isbn; private final String title;
    private final List<BookCopy> copies = new ArrayList<>();
    public Book(Isbn isbn, String title, int copyCount) {
        this.isbn = isbn; this.title = title;
        for (int i = 1; i <= copyCount; i++) copies.add(new BookCopy(isbn.value() + "-" + i));
    }
    public Isbn isbn() { return isbn; }
    public Optional<BookCopy> availableCopy() { return copies.stream().filter(BookCopy::isAvailable).findFirst(); }
}

// Encapsulation (P1): state changes only through methods that keep it valid
public class BookCopy {
    private final String barcode;
    private boolean available = true;
    BookCopy(String barcode) { this.barcode = barcode; }
    boolean isAvailable() { return available; }
    void checkOut() { if (!available) throw new IllegalStateException("Already out"); available = false; }
    void checkIn() { available = true; }
}

// Abstraction + polymorphism (P3, P5): membership rules vary by type
public interface MembershipPlan {
    int maxBooks();
    int loanDays();
    BigDecimal finePerDay();
}
public class RegularPlan implements MembershipPlan {
    public int maxBooks() { return 3; } public int loanDays() { return 14; }
    public BigDecimal finePerDay() { return new BigDecimal("10"); }
}
public class PremiumPlan implements MembershipPlan {
    public int maxBooks() { return 10; } public int loanDays() { return 30; }
    public BigDecimal finePerDay() { return new BigDecimal("5"); }
}

// Composition over inheritance (P7): a Member HAS a plan, so upgrading is just a swap
public class Member {
    private final String id;
    private MembershipPlan plan;
    private final List<Loan> activeLoans = new ArrayList<>();
    public Member(String id, MembershipPlan plan) { this.id = id; this.plan = plan; }
    public void upgrade(MembershipPlan p) { this.plan = p; }
    boolean canBorrow() { return activeLoans.size() < plan.maxBooks(); }
    MembershipPlan plan() { return plan; }
    List<Loan> loans() { return activeLoans; }
}

record Loan(BookCopy copy, Member member, LocalDate borrowedOn, LocalDate dueOn) {}

public class LibraryService {
    private final Map<Isbn, Book> catalogue = new HashMap<>();      // aggregation (P8)
    private final Clock clock;
    public LibraryService(Clock clock) { this.clock = clock; }      // injected: testable

    public void addBook(Book b) { catalogue.put(b.isbn(), b); }

    public Loan borrow(Member m, Isbn isbn) {
        if (!m.canBorrow()) throw new IllegalStateException("Borrow limit reached");
        Book book = Optional.ofNullable(catalogue.get(isbn)).orElseThrow();
        BookCopy copy = book.availableCopy().orElseThrow(() -> new IllegalStateException("No copy available"));
        copy.checkOut();
        LocalDate today = LocalDate.now(clock);
        Loan loan = new Loan(copy, m, today, today.plusDays(m.plan().loanDays()));
        m.loans().add(loan);
        return loan;
    }

    public BigDecimal returnCopy(Loan loan) {
        loan.copy().checkIn();
        loan.member().loans().remove(loan);
        long lateDays = Math.max(0, ChronoUnit.DAYS.between(loan.dueOn(), LocalDate.now(clock)));
        return loan.member().plan().finePerDay().multiply(BigDecimal.valueOf(lateDays));
    }
}
```

**Self-check: which concept did each choice use?**

| Decision | Concept |
|---|---|
| `BookCopy.available` is private, changed only by `checkOut`/`checkIn` | Encapsulation |
| `MembershipPlan` interface | Abstraction |
| `plan.finePerDay()` gives a different answer per plan | Runtime polymorphism |
| `Member` has a plan instead of `PremiumMember extends Member` | Composition over inheritance |
| `Book` creates its copies; `LibraryService` holds books | Composition vs aggregation |
| `Isbn`, `Loan` as records | Value objects, immutability |
| `Clock` passed in | Dependency injection (leads into SOLID D) |

**Extensions to practise:** reservations (a queue per book, notify the next member: Observer); a student plan (one new class); fines paid online (`PaymentMethod` from P3).

## Quick-fire OOP questions

| Question | Short answer |
|---|---|
| Four pillars of OOP? | Encapsulation, abstraction, inheritance, polymorphism |
| Encapsulation vs abstraction? | Encapsulation hides **data** and protects invariants; abstraction hides **implementation** behind a contract |
| Why doesn't Java support multiple class inheritance? | The diamond problem (two parents with the same method). Java allows multiple interfaces; a clash between `default` methods must be resolved explicitly |
| Can you override a static method? | No, you can only hide it. Static calls are resolved at compile time |
| Can a constructor be overridden? | No. Constructors aren't inherited; you chain them with `super(...)` |
| `final` on class / method / variable? | Can't extend / can't override / can't reassign |
| `==` vs `equals`? | Reference equality vs logical equality (which you define) |
| Why override `hashCode` with `equals`? | Hash-based collections need equal objects to land in the same bucket |
| Shallow vs deep copy? | Shallow copies references (shared inner objects); deep copies the whole graph |
| What is coupling and cohesion? | Coupling: how much classes depend on each other (want low). Cohesion: how focused one class is (want high) |
