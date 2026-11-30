---
layout: project
title: Embers of the Arcane
section: projects
category: 独立游戏
status: 重置开发中
status_class: development
platform: 策略卡牌 / EOTA v2
description: 末法时代，魔力渐熄。一个关于魔法余烬的卡牌对战项目，正在重建它的规则与内核。
links:
  - label: 重置版 EOTA v2
    url: https://github.com/NullaDev/EOTA-v2
  - label: 查看旧原型
    url: https://github.com/NullaDev/Embers-of-the-Arcane
---
## 余烬之中，重新出发

Embers of the Arcane 是一个独立的卡牌对战游戏项目，与 [CardFighter](/products/cardfighter.html) 有不同的玩法与开发路线。当前项目已放弃旧原型，在 EOTA v2 中重新开发。

重置版以多路战场、双方秘密规划与自动结算为设计方向。在魔力逐渐枯竭的世界中，围绕牌组与战场部署展开策略对抗。当前规则与可用构建请查阅重置版仓库。

## 为什么重置？

旧原型的问题出在规则内核：原子操作不构成交换幺半群，导致组合操作在执行游戏规则时不稳定。继续堆叠卡牌内容无法解决这一基础问题，因此开发转向了内核重构。

简单来说，复杂效果需要有明确、可靠的组合与结算方式。重置的目标，是先让规则站稳，再继续扩展游戏。

## 两个仓库，各自记录一段路

- [Embers-of-the-Arcane](https://github.com/NullaDev/Embers-of-the-Arcane)：已丢弃的原型，用于回顾早期设计。
- [EOTA-v2](https://github.com/NullaDev/EOTA-v2)：当前重置开发仓库，进展、运行说明与版本信息以这里为准。

本站将其标记为重置开发中，不将旧原型作为正式版本推广。
