---
title: "Simulate a manual clutch in JavaScript"
subtitle: "Two spinning things and the friction between them."
description: "The physics behind stalling, creeping and the biting point, in about 20 lines of JavaScript. Taken from a Three.js driving game, with a version you can drive here."
date: 2026-12-15
topic: Games
demo: clutch
next: [write-a-query-language-in-go, javascript-date-off-by-one-day]
---

I'm building a small driving game in Three.js, for people who want to practise a manual car before they try a real one. Drawing the city was the easy part. The hard part was a clutch that **feels** right: lift it slowly and the car creeps, drop it and the engine dies.

{{< demo "clutch" >}}Press “Lift it slowly”, then “Dump it”. Then try it yourself with the sliders.{{< /demo >}}

## What a clutch does

There are two spinning things. The engine is one. The wheels, seen through the gearbox, are the other. The clutch presses them together, and friction pulls their speeds towards each other.

- **Pedal down:** no friction. Each spins alone.
- **Halfway:** some friction. They slip, and the faster one drags the slower one along. This is the *biting point*.
- **Pedal up:** full friction. They turn as one.

So the clutch isn't a switch. It's a **limit on how much force can pass through**.

## The code

```js
// how hard the plates press: 0 = pedal down, 1 = pedal up
const grip = smoothstep(0.72, 0.28, pedal);

const engineSpeed = rpm * Math.PI / 30;           // radians per second
const wheelSpeed  = carSpeed / WHEEL_RADIUS * gearRatio;

// friction tries to close the gap, up to the clutch's limit
const limit  = 170 * grip;
const torque = clamp(25 * (engineSpeed - wheelSpeed), -limit, limit);

// the same torque slows the engine and pushes the car
engine.speed += (engineTorque - torque) / ENGINE_INERTIA * dt;
carSpeed     += (torque * gearRatio / WHEEL_RADIUS - drag) / CAR_MASS * dt;

if (rpm < 380) stall();
```

The line with `clamp` is the whole clutch. Nothing in this code says "stall if the pedal comes up too fast". It happens by itself: full friction meets a car that isn't moving, the engine gets dragged below 380 rpm, and it dies.

That's what I like about small simulations. Get the cause right, and you don't have to script the effects.

## Why the car creeps

A real engine has an idle control. When the speed drops, it adds a little power to stay alive:

```js
const idle = rpm < 850 ? clamp((850 - rpm) * 0.3, 0, 90) : 0;
```

Lift the clutch gently and this is enough to move the car at walking pace, with no accelerator at all. It's also the first exercise at many driving schools.

These two numbers set the whole feel. With too much idle power, the car can't stall and teaches you nothing. With too little, it always stalls.

## Take small steps in time

At 60 frames per second, each step is 16 ms. That's too long here. The friction corrects the speed, overshoots, corrects back, and the car shakes or explodes.

Cut each frame into smaller steps:

```js
const n = Math.ceil(frameTime * 240);
for (let i = 0; i < n; i++) step(frameTime / n);
```

At 240 steps per second it's stable, and it costs almost nothing, because it's only a little arithmetic.

> [!TIP] Limit the frame time too
> When the player returns from another tab, the first frame can be several seconds long. Cap it at about 50 ms, or the car jumps through a wall.

## Test the feeling

You can't write a test for "feels right", but you can test what makes it so. I run the physics without any graphics, and check two things:

- lifting the pedal slowly in first gear ends at about 6 km/h
- dropping the pedal stalls the engine

Whenever I change a number, I check both again.

## Where Three.js comes in

Almost nowhere. The physics produces a position, a direction and a speed. Three.js puts the car there and draws it. Keep the two apart, and you can test the physics without a screen, or reuse it in a flat drawing. That's exactly what the car at the top of this page is.
