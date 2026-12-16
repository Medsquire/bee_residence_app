import React, { useState } from 'react';
import PageHeader from '../components/common/PageHeader';
import AddIconButton from '../components/common/AddIconButton';
import Badge from '../components/common/Badge';
import EmptyState from '../components/common/EmptyState';
import MemberCard from '../components/family/MemberCard';
import MemberFormModal from '../components/family/MemberFormModal';
import PetCard from '../components/family/PetCard';
import PetFormModal from '../components/family/PetFormModal';
import { useAuth } from '../context/AuthContext';
import { useHousehold } from '../context/HouseholdContext';
import { Users, Heart } from 'lucide-react';

export default function FamilyPage() {
  const { isHead } = useAuth();
  const { members, pets = [] } = useHousehold();

  const [activeTab, setActiveTab] = useState('members'); // 'members' | 'pets'
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [memberToEdit, setMemberToEdit] = useState(null);

  const [isPetFormOpen, setIsPetFormOpen] = useState(false);
  const [petToEdit, setPetToEdit] = useState(null);

  const handleOpenAdd = () => {
    if (activeTab === 'pets' || !isHead) {
      setPetToEdit(null);
      setIsPetFormOpen(true);
    } else {
      setMemberToEdit(null);
      setIsFormOpen(true);
    }
  };

  const handleOpenAddPet = () => {
    setPetToEdit(null);
    setIsPetFormOpen(true);
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Header */}
      <PageHeader
        title="Family Members & Pets"
        badge={
          <Badge variant="primary" size="md">
            {members.length} {members.length === 1 ? 'Member' : 'Members'} · {pets.length} {pets.length === 1 ? 'Pet' : 'Pets'}
          </Badge>
        }
        inlineAction={
          <AddIconButton
            onClick={handleOpenAdd}
            label={activeTab === 'pets' ? 'Add Pet' : 'Add Member or Pet'}
          />
        }
      />

      {/* Toggle View Tabs: Members vs Household Pets */}
      <div className="grid grid-cols-2 sm:inline-flex items-center gap-2 border-b border-blue-100/70 dark:border-slate-700/70 pb-1.5">
        <button
          type="button"
          onClick={() => setActiveTab('members')}
          className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs cursor-pointer ${
            activeTab === 'members'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-200'
          }`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span className="truncate">Members ({members.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('pets')}
          className={`flex items-center justify-center gap-1.5 sm:gap-2 px-3 sm:px-3.5 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all shadow-xs cursor-pointer ${
            activeTab === 'pets'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'glass-card text-slate-700 dark:text-slate-200 hover:text-blue-600 dark:hover:text-sky-400 hover:border-blue-200'
          }`}
        >
          <Heart className="w-4 h-4 text-rose-500 shrink-0" />
          <span className="truncate">Household Pets ({pets.length})</span>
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
              icon={Heart}
              actionLabel="Add Pet"
              onAction={handleOpenAddPet}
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

      {/* Member Form Modal */}
      <MemberFormModal
        isOpen={isFormOpen}
        onClose={() => {
          setIsFormOpen(false);
          setMemberToEdit(null);
        }}
        memberToEdit={memberToEdit}
        onSwitchToPet={() => {
          setIsFormOpen(false);
          setMemberToEdit(null);
          setPetToEdit(null);
          setIsPetFormOpen(true);
        }}
      />

      {/* Pet Form Modal */}
      <PetFormModal
        isOpen={isPetFormOpen}
        onClose={() => {
          setIsPetFormOpen(false);
          setPetToEdit(null);
        }}
        petToEdit={petToEdit}
        onSwitchToMember={
          isHead
            ? () => {
                setIsPetFormOpen(false);
                setPetToEdit(null);
                setMemberToEdit(null);
                setIsFormOpen(true);
              }
            : null
        }
      />
    </div>
  );
}
