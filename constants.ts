import type { GameDataDefinition } from './types';

export const TILE_SIZE = 32; // pixels
export const PLAYER_SPEED = 5.25; // grid units per second

// Animation Speeds
export const PLAYER_ANIMATION_SPEED = 150; // ms per frame
export const NPC_ANIMATION_SPEED = 200; // ms per frame
export const FIREBALL_ANIMATION_SPEED = 100; // ms per frame

// Boss Fight Mechanics
export const PLAYER_INITIAL_HP = 4;
export const PLAYER_INVINCIBILITY_DURATION = 1500; // ms
export const BOSS_SPEED = 2; // tiles per second
export const FIREBALL_SPEED = 5.6; // tiles per second
export const BOSS_FIRE_RATE = 511; // ms between shots

// Slime Boss Mechanics
export const SLIME_GROW_TIME = 1000; // ms to reach full size
export const SLIME_SHRINK_TIME = 1000; // ms to shrink back
export const SLIME_PAUSE_TIME = 500; // ms to wait at max/min size
export const SLIME_MAX_SCALE = 2;


export const DEFAULT_GAME_DATA: GameDataDefinition = {
  title: "Java Basics Adventure",
  levels: [
    {
      id: 1,
      title: "Java Fundamentals",
      rooms: [
        {
          id: 1,
          npcVariant: 1,
          npc: {
            name: "Syntax Sage",
            dialog: [
              "Welcome, adventurer! Java is a statically-typed language.",
              "This means you must declare a variable's type before you use it.",
              "For example: `int myNumber = 10;`",
              "Answer the question to proceed."
            ],
          },
          gateQuestion: {
            question: "What must you declare for a variable in a statically-typed language like Java?",
            options: ["Its name", "Its type", "Its value", "Its size"],
            correctAnswerIndex: 1,
            explanation: "In statically-typed languages, the type of a variable (like int, String, etc.) must be known at compile-time."
          }
        },
        {
          id: 2,
          npcVariant: 4,
          npc: {
            name: "Primitive Protector",
            dialog: [
              "Halt! You must understand primitive types.",
              "Java has 8 of them: byte, short, int, long, float, double, boolean, and char.",
              "Unlike objects, they hold their values directly. 'String' is an Object, not a primitive!",
              "A guardian tests your knowledge ahead."
            ],
          },
          gateQuestion: {
            question: "Which of these is a primitive type?",
            options: ["String", "Array", "Scanner", "double"],
            correctAnswerIndex: 3,
            explanation: "`double` is one of the 8 primitive data types in Java for floating-point numbers."
          }
        },
        {
          id: 3,
          npcVariant: 5,
          npc: {
            name: "Main Method Master",
            dialog: [
              "Every great journey has a starting point.",
              "In Java, that starting point is the `main` method.",
              "The Java Virtual Machine (JVM) looks for `public static void main(String[] args)` to begin execution.",
              "The final challenge of this level awaits you."
            ],
          },
          isBossRoom: true,
        }
      ],
      boss: {
        name: "The Guardian of Primitives",
        introDialog: [
          "I guard the path to deeper knowledge.",
          "Answer my questions to prove your mastery of the fundamentals!"
        ],
        questions: [
          {
            question: "Which of these is NOT a primitive data type in Java?",
            options: ["int", "boolean", "String", "char"],
            correctAnswerIndex: 2,
            explanation: "'String' is an object in Java, not a primitive type. The others are primitives."
          },
          {
            question: "What is the entry point of a Java application?",
            options: ["run()", "start()", "main()", "execute()"],
            correctAnswerIndex: 2,
            explanation: "The `public static void main(String[] args)` method is the entry point for any Java program."
          },
           {
            question: "A variable's type must be declared in Java because it is...?",
            options: ["Dynamically-typed", "Statically-typed", "Not typed", "Optionally-typed"],
            correctAnswerIndex: 1,
            explanation: "Java is statically-typed, meaning variable types are checked at compile-time, not run-time."
          }
        ],
        winDialog: ["You have mastered the fundamentals. The path to Object-Oriented Programming is open."],
        loseDialog: [
          "You have been defeated...",
          "But true knowledge is forged in failure. The level will restart. Study and try again!"
        ]
      }
    },
    {
      id: 2,
      title: "Object-Oriented Programming",
      rooms: [
        {
          id: 1,
          npcVariant: 2,
          npc: {
            name: "Object Oracle",
            dialog: [
              "You've come far! In Java, almost everything is an object.",
              "Objects have states (fields) and behaviors (methods).",
              "Think of a `Dog` object. It might have a `name` (state) and can `bark()` (behavior).",
              "Proceed, and show you understand how objects are born."
            ],
          },
          gateQuestion: {
            question: "What are the two main components of an object in Java?",
            options: ["States and Behaviors", "Constants and Variables", "Classes and Interfaces", "Public and Private"],
            correctAnswerIndex: 0,
            explanation: "Objects encapsulate state (data in fields) and behavior (logic in methods)."
          }
        },
        {
            id: 2,
            npcVariant: 6,
            npc: {
              name: "Constructor Craftsman",
              dialog: [
                "An object is born from a class, its blueprint.",
                "To create an actual object instance, you use the `new` keyword.",
                "For example: `Dog myDog = new Dog();`",
                "This calls the Dog's constructor and allocates memory for the new object."
                ]
            },
            gateQuestion: {
              question: "Which keyword is used to create a new instance of an object?",
              options: ["create", "instance", "new", "object"],
              correctAnswerIndex: 2,
              explanation: "'new' is the keyword used to allocate memory and create a new object instance."
            }
        },
        {
            id: 3,
            npcVariant: 7,
            npc: {
              name: "Encapsulation Expert",
              dialog: [
                "A key principle of OOP is Encapsulation.",
                "It means bundling the data (fields) and the methods that operate on that data together within a class.",
                "This protects the data from outside interference. It's like a capsule!",
                "The final challenge is ahead. Prepare yourself."
                ]
            },
            isBossRoom: true
        }
      ],
      boss: {
        name: "The Compiler",
        introDialog: [
          "I am The Compiler! Your code must satisfy my rules to run.",
          "Dodge my exceptions and answer my questions to prove your worth."
        ],
        questions: [
          {
            question: "A 'class' is often described as a blueprint for creating what?",
            options: ["Methods", "Variables", "Objects", "Packages"],
            correctAnswerIndex: 2,
            explanation: "A class is a template or blueprint from which objects are created."
          },
          {
            question: "What principle describes bundling data and methods that work on that data within one unit?",
            options: ["Inheritance", "Polymorphism", "Abstraction", "Encapsulation"],
            correctAnswerIndex: 3,
            explanation: "Encapsulation is the practice of bundling the data (attributes) and methods (behaviors) that operate on the data into a single unit, or class."
          },
          {
            question: "Which keyword is essential for creating an object from a class blueprint?",
            options: ["new", "create", "build", "get"],
            correctAnswerIndex: 0,
            explanation: "The `new` keyword is used to instantiate a class by allocating memory for a new object."
          }
        ],
        winDialog: [
            "Impressive! Your knowledge is sound.",
            "You have passed the final test and proven your mastery."
        ],
        loseDialog: [
            "Compilation Error! You have run out of HP.",
            "Don't worry, every developer sees errors. The level will restart. Study and try again!"
        ]
      }
    }
  ]
};