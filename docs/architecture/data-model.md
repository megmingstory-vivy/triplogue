# Data Model

Triplogue のデータモデル

<br>

## Core Entities

| Entity       | Description                      |
| ------------ | -------------------------------- |
| User         | Triplogue を利用するユーザー     |
| Trip         | 1つの旅行のまとまり              |
| Pin          | 旅の中の体験（場所・時間・メモ） |
| Photo        | Pin に紐づく写真                 |
| Subscription | ユーザーの課金状態               |

<br>

## Domain Concept

Triplogue では **体験の単位を Pin として扱う。**

Trip
└ Pin (experience)
└ Photos

- Trip → 旅
- Pin → 体験（場所・時間・メモ）
- Photo → 体験の素材

<br>

```mermaid
erDiagram

USER {
  uuid id
  string email
}

TRIP {
  uuid id
  string title
  timestamp created_at
}

PIN {
  uuid id
  string location_name
  timestamp taken_at
}

PHOTO {
  uuid id
  string storage_key
}

SUBSCRIPTION {
  uuid id
  string status
}

USER ||--o{ TRIP : owns
TRIP ||--o{ PIN : contains
PIN ||--o{ PHOTO : has
USER ||--|| SUBSCRIPTION : has
```
