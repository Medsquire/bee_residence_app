import React, { useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import AddIconButton from '../components/common/AddIconButton';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import MemberCard from '../components/family/MemberCard';
import MemberFormModal from '../components/family/MemberFormModal';
import PetCard from '../components/family/PetCard';
import PetFormModal from '../components/family/PetFormModal';
import ActivityTimeline from '../components/family/ActivityTimeline';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { Users, History, Heart, Plus } from 'lucide-react';

export default function FamilyPage() {
  const { isHead } = useAuth();
  const { members, pets = [], activityLogs } = useHousehold();

  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'pets' | 'activity'
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState(null);

  const [isPetFormOpen, setIsPetFormOpen] = useState(false);
  const [petToEdit, setPetToEdit] = useState(null);

  const handleOpenAdd = () => {
    if (activeTab === 'pets') {
      setPetToEdit(null);
      setIsPetFormOpen(true);
    } else {
      setMemberToEdit(null);
      setIsFormOpen(true);
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <PageHeader
        title="Family Members & Household"
        badge={
          <Badge variant="primary" size="md">
            {members.length} Members · {pets.length} Pets
          </Badge>
        }
        inlineAction={
          isHead || activeTab === 'pets' ? (
            <AddIconButton
              onClick={handleOpenAdd}
              label={activeTab === 'pets' ? 'Add Pet' : 'Add Member'}
            />
          ) : null
        }
      />

      {/* Toggle View Tabs: Members vs Pets vs Household Audit Log - Mobile friendly */}
      <div className="flex items-center gap-1.5 sm:gap-2 border-b border-blue-100/70 dark:border-slate-700/70 pb-1.5 overflow-x-auto no-scrollbar">
        <button
          onClick={() => setActiveTab('members')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
            activeTab === 'members'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Registered Members ({members.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('pets')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
            activeTab === 'pets'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-200'
          }`}
        >
          <Heart className="w-4 h-4 text-rose-500" />
          <span>Household Pets ({pets.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('activity')}
          className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs ${
            activeTab === 'activity'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-200'
          }`}
        >
          <History className="w-4 h-4" />
          <span>Activity Audit Log ({activityLogs.length})</span>
        </button>
      </div>

      {/* Content based on tab */}
      {activeTab === 'members' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
          {members.map((member) => (
            <MemberCard
              key={member.id}
              member={member}
              onEdit={(m) => {
                setMemberToEdit(m);
                setIsFormOpen(true);
              }}
            />
          ))}
        </div>
      )}

      {activeTab === 'pets' && (
        <div>
          {pets.length === 0 ? (
            <EmptyState
              title="No Household Pets Registered"
              description="Register your dogs, cats, or other companion animals for society pet park access and safety tags."
              icon={Heart}
              actionLabel="Add Pet"
              onAction={() => {
                setPetToEdit(null);
                setIsPetFormOpen(true);
              }}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
              {pets.map((pet) => (
                <PetCard
                  key={pet.id}
                  pet={pet}
                  onEdit={(p) => {
                    setPetToEdit(p);
                    setIsPetFormOpen(true);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'activity' && (
        <ActivityTimeline logs={activityLogs} />
      )}

      {/* Member Form Modal */}
      <MemberFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setMemberToEdit(null);
        }}
        memberToEdit={memberToEdit}
      />

      {/* Pet Form Modal */}
      <PetFormModal
        isOpen={isPetFormOpen}
        onClose={() => {
          setIsPetFormOpen(false);
          setPetToEdit(null);
        }}
        petToEdit={petToEdit}
      />
    </div>
  );
}
