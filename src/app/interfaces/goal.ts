export interface Goal {
  _id: string;
  nameGoal: string;
  totalGoal: number;
  totalSaved: number;
  percentage: number;
}

export interface GoalCreate {
  nameGoal: string;
  totalGoal: number;
}

export interface GoalUpdate {
  nameGoal: string;
  totalToSaved: number;
}
