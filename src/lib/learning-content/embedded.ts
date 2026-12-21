import type { LearningTopic } from './types';

export const embeddedTopics: LearningTopic[] = [
  {
    slug: 'arm-cortex-m',
    name: 'ARM Cortex-M',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'The Cortex-M programmer\'s model: registers, Thumb-2 instruction set, memory map, NVIC interrupts and the boot sequence.',
    keyConcepts: ['registers (R0–R15)', 'Thumb-2 ISA', 'memory map', 'NVIC and exceptions', 'boot and vector table'],
    body: `## Overview

ARM Cortex-M cores (M0/M0+, M3, M4, M7, M33) dominate microcontrollers. They implement the ARMv6-M / ARMv7-M / ARMv8-M architectures with a simple, deterministic programmer's model designed for C development.

## Programmer's model

| Register | Purpose |
|---|---|
| R0–R12 | General purpose |
| R13 (SP) | Stack pointer (MSP main / PSP process) |
| R14 (LR) | Link register — return address on function call |
| R15 (PC) | Program counter (bit 0 must be 1 for Thumb state) |
| xPSR | Combined APSR/IPSR/EPSR — flags, interrupt number, Thumb bit |
| PRIMASK, BASEPRI, FAULTMASK | Interrupt masking registers |

- **Thumb-2** mixes 16-bit and 32-bit instructions for code density; there is no ARM (32-bit) state on most Cortex-M cores.
- **Memory map** is fixed: flash at \`0x0000_0000\`, SRAM at \`0x2000_0000\`, peripherals at \`0x4000_0000\`, system space (NVIC, SysTick, SCB) at \`0xE000_E000\`.
- **NVIC** supports prioritized, nestable interrupts; the vector table holds the initial stack pointer and exception handlers.

## Boot sequence

~~~text
1. Core reads initial MSP from vector table[0]
2. Core reads reset handler address from vector table[1]
3. Reset_Handler copies .data from flash to RAM, zeroes .bss
4. Calls SystemInit() (clock/PLL setup), then main()
~~~

Handler names follow CMSIS conventions (\`SysTick_Handler\`, \`USART1_IRQHandler\`). The \`.data\`/\`.bss\` initialisation and vector table placement are defined by the linker script.

## Common pitfalls

- Forgetting the Thumb bit (LSB = 1) when loading a function pointer into PC — causes a HardFault.
- Stack alignment: AAPCS requires 8-byte aligned stacks at public interfaces (the core auto-aligns on exception entry if CCR.STKALIGN is set).
- Writing ISR-shared variables without \`volatile\`, or missing memory barriers around DMA buffers.
- Assuming peripherals are zeroed at reset — always configure clocks and pins explicitly.

## Interview check

- What happens automatically when an interrupt fires on Cortex-M?
- What are MSP and PSP used for?
- Why does the linker script matter for embedded C programs?
`,
  },
  {
    slug: 'rtos-basics',
    name: 'RTOS Basics',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Tasks, scheduling, priority inversion, mutexes, queues and interrupt interaction in a real-time operating system such as FreeRTOS.',
    keyConcepts: ['tasks and contexts', 'preemptive priority scheduling', 'priority inversion', 'mutex vs semaphore', 'ISR-safe APIs'],
    body: `## Overview

A real-time operating system lets firmware be structured as independent tasks that block on events instead of spinning in a super-loop. Correctness depends on meeting deadlines, so scheduling and synchronisation behaviour matter as much as functionality.

## Task model

- Each task has its own stack, priority and state (Running, Ready, Blocked, Suspended).
- The scheduler runs the highest-priority ready task; a **tick** (typically 1–10 ms) drives time slices and timeouts.
- Switching happens at the tick, on blocking API calls, or immediately from an ISR when a higher-priority task is woken (**preemption**).

## Scheduling and priority issues

- **Rate-monotonic rule of thumb** — shorter period/deadline → higher priority.
- **Priority inversion** — a low-priority task holds a lock needed by a high-priority task, while a medium task preempts the holder. Solutions: priority inheritance (mutexes) or priority ceiling.
- **Starvation** — a high-rate task can starve lower-priority work; use cooperative yields or lower rates.
- Keep **ISRs short**: read data, send to a queue via the \`...FromISR\` API, request a context switch (\`portYIELD_FROM_ISR\`), and let a task do the heavy work.

## Synchronisation primitives

| Primitive | Use |
|---|---|
| Mutex | Mutual exclusion with priority inheritance (tasks only) |
| Binary semaphore | Signal from task/ISR to task |
| Counting semaphore | Manage N resources / count events |
| Queue | Pass fixed-size messages between tasks/ISRs (copy semantics) |
| Event group | Wait for multiple flags |

~~~c
// Producer task -> consumer task through a queue
xQueueSend(data_q, &sample, pdMS_TO_TICKS(10));
// Consumer blocks until data arrives instead of polling
if (xQueueReceive(data_q, &sample, portMAX_DELAY) == pdTRUE) process(&sample);
~~~

## Common pitfalls

- Calling non-ISR-safe APIs from an interrupt handler.
- Using a mutex inside an ISR (not allowed; use a semaphore).
- Stack overflow — size stacks from high-water-mark measurements and enable stack checking in debug builds.
- Holding a lock while blocking on I/O or calling \`vTaskDelay\`.

## Interview check

- What is priority inversion and how does a mutex solve it?
- When would you use a queue instead of a global variable with a semaphore?
- Why must ISRs defer work to tasks?
`,
  },
  {
    slug: 'bare-metal-programming',
    name: 'Bare-Metal Programming',
    difficulty: 'beginner',
    estimatedMinutes: 16,
    summary: 'Writing firmware without an OS: startup code, linker scripts, memory-mapped registers and polling vs interrupt-driven design.',
    keyConcepts: ['startup code and reset vector', 'linker script sections', 'memory-mapped I/O', 'volatile and barriers', 'super-loop with interrupts'],
    body: `## Overview

Bare-metal firmware runs directly on the processor with no operating system. You control everything: the reset handler, memory layout, peripheral registers and the main loop. It is simple, deterministic and ideal for small or hard-real-time devices.

## The pieces of a bare-metal project

1. **Startup code** — initial stack pointer, vector table, reset handler that copies \`.data\`, zeroes \`.bss\`, enables the FPU if present and calls \`main()\`.
2. **Linker script** — places \`.text\` and \`.rodata\` in flash, \`.data\`/\`.bss\`/\`heap\`/\`stack\` in RAM, defines symbols like \`_estack\` and \`_sidata\`.
3. **Device header** — memory-mapped register structs and bit definitions (CMSIS or vendor header).
4. **Main loop + interrupts** — initialise clocks and peripherals, then either poll flags or handle events in ISRs.

~~~c
// Memory-mapped GPIO register (example layout)
#define GPIOA_BASE 0x40020000UL
#define GPIOA_MODER (*(volatile uint32_t *)(GPIOA_BASE + 0x00))

void led_init(void) {
  RCC_AHB1ENR |= (1u << 0);            // enable GPIOA clock
  GPIOA_MODER &= ~(3u << (5 * 2));     // clear mode bits for PA5
  GPIOA_MODER |=  (1u << (5 * 2));     // PA5 = general-purpose output
}
~~~

## Key rules

- Every hardware register must be accessed through a **\`volatile\`** pointer so the compiler does not optimise reads/writes away.
- Use **memory barriers** (\`__DMB()\`, \`__DSB()\`) around DMA descriptors and interrupt-shared buffers.
- Read-modify-write on shared registers needs care: ISR and main code touching the same register can race — disable interrupts briefly or use atomic set/reset registers.
- Prefer interrupt-driven I/O with a ring buffer over busy-wait polling, except in time-critical bit-banging.

## Common pitfalls

- Missing \`volatile\` → loop waiting for a status flag never re-reads memory.
- Linker script stack/heap overlap → silent corruption. Check the map file.
- Forgetting to enable the peripheral clock before writing its registers (writes are ignored).

## Interview check

- What does startup code do before \`main()\` is called?
- Why is \`volatile\` required for memory-mapped registers?
- How would you pass data from an ISR to the main loop safely?
`,
  },
  {
    slug: 'peripherals-interrupts',
    name: 'Peripherals & Interrupts',
    difficulty: 'intermediate',
    estimatedMinutes: 18,
    summary: 'Drivers for UART, SPI, I2C, timers, ADC and DMA, plus NVIC priorities, debouncing and interrupt latency trade-offs.',
    keyConcepts: ['UART / SPI / I2C', 'NVIC priorities and preemption', 'DMA transfers', 'ring buffers', 'interrupt latency'],
    body: `## Overview

Most embedded work is interfacing with peripherals. Each peripheral block (UART, SPI, I2C, timer, ADC, DMA) has control/status/data registers, a clock enable, and often an interrupt line to the NVIC.

## Common peripherals at a glance

| Peripheral | Typical use | Key details |
|---|---|---|
| UART | Console, GPS, modems | Baud rate from clock divisor; TXE/RXNE flags; framing errors |
| SPI | Flash, displays, sensors | Full-duplex; CPOL/CPHA modes; chip-select per device |
| I2C | Sensors, EEPROM | Open-drain with pull-ups; START/ACK/NACK; clock stretching; 7-bit address + R/W |
| Timer / PWM | Periodic ticks, motor control | Prescaler + auto-reload; compare channels drive PWM |
| ADC | Analog sensors | Sampling time, resolution, conversion-complete interrupt; often DMA-driven |
| DMA | Memory-to-memory/peripheral copies | Offloads CPU; completion/error interrupts; cache/alignment concerns |

## Interrupt handling pattern

~~~c
// UART RX interrupt -> ring buffer -> main loop parser
static volatile uint8_t rx_buf[256];
static volatile uint16_t head, tail;

void USART1_IRQHandler(void) {
  if (USART1->SR & USART_SR_RXNE) {
    uint8_t b = (uint8_t)USART1->DR;        // reading DR clears RXNE
    uint16_t next = (uint16_t)((head + 1) & 0xFF);
    if (next != tail) { rx_buf[head] = b; head = next; }  // drop if full
  }
  // handle overrun/error flags explicitly
}
~~~

- Configure NVIC preemption and sub-priorities (\`NVIC_SetPriority\`), enable the IRQ (\`NVIC_EnableIRQ\`), and clear pending flags before enabling.
- **DMA** moves blocks without CPU involvement; for cache-coherent systems, clean/invalidate cache lines around buffers.
- **Debouncing** buttons: sample periodically in a timer ISR or use a state machine; avoid blocking \`delay()\` calls.

## Common pitfalls

- Not clearing the interrupt flag → handler re-enters forever.
- Long ISRs raising latency for other interrupts; measure with a GPIO toggle and scope/logic analyser.
- Sharing 32-bit variables with ISRs without volatile/atomic handling (torn reads/writes on 8/16-bit MCUs).
- I2C bus lockup when a slave holds SDA low; implement bus-recovery clock pulses.

## Interview check

- How do you implement a non-blocking UART receive driver?
- What is the difference between polling, interrupt and DMA-driven I/O?
- How do NVIC priority groupings affect nested interrupts?
`,
  },
];
