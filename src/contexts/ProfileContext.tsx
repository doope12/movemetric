import { createContext, useContext, ReactNode } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { getProfile, updateProfile as updateProfileDb, Profile } from "@/lib/db";
import { useAuth } from "@/contexts/AuthContext";

const DEFAULT_PROFILE: Profile = {
  full_name: "Athlete",
  avatar_url: null,
  age: null,
  gender: null,
  height_cm: null,
  weight_kg: null,
  fitness_level: null,
  experience: null,
  gym_access: false,
  home_equipment: [],
  primary_goal: null,
  coach_bio: null,
};

interface ProfileContextType {
  profile: Profile;
  updateProfile: (patch: Partial<Profile>) => Promise<Profile>;
  loading: boolean;
}

const ProfileContext = createContext<ProfileContextType>({
  profile: DEFAULT_PROFILE,
  updateProfile: async () => DEFAULT_PROFILE,
  loading: true,
});

export function ProfileProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: profile, isLoading } = useQuery({
    queryKey: ["profile", user?.id],
    queryFn: getProfile,
    enabled: !!user,
  });

  const mutation = useMutation({
    mutationFn: updateProfileDb,
    onSuccess: (next) => {
      queryClient.setQueryData(["profile", user?.id], next);
    },
  });

  const update = (patch: Partial<Profile>) => mutation.mutateAsync(patch);

  return (
    <ProfileContext.Provider
      value={{ profile: profile ?? DEFAULT_PROFILE, updateProfile: update, loading: isLoading }}
    >
      {children}
    </ProfileContext.Provider>
  );
}

export const useProfile = () => useContext(ProfileContext);