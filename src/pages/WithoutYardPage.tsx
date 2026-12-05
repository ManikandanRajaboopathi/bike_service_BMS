import { useState } from 'react'
import BikesPage from './BikesPage'
import AddBikePage from './AddBikePage'
import { type Bike, type BikeFormData } from '../types'

interface WithoutYardPageProps {
  bikes?: Bike[]
  onAdd?: (data: BikeFormData) => void
  onUpdate?: (updated: Bike) => void
  onDelete?: (id: number) => void
}

export default function WithoutYardPage({ bikes = [], onAdd, onUpdate, onDelete }: WithoutYardPageProps) {
  const [showAddForm, setShowAddForm] = useState(false)

  const withoutYardBikes = bikes.filter(
    b => !b.yardName || b.yardName.trim() === '' || b.yardName.toLowerCase() === 'without yard'
  )

  if (showAddForm) {
    return (
      <AddBikePage
        yardName="Without Yard"
        onBack={() => setShowAddForm(false)}
        onSave={(data) => {
          setShowAddForm(false)
          if (onAdd) onAdd({ ...data, yardName: data.yardName || 'Without Yard' })
        }}
      />
    )
  }

  return (
    <BikesPage
      bikes={withoutYardBikes}
      onAdd={onAdd}
      onUpdate={onUpdate}
      onDelete={onDelete}
      isWithoutYardPage={true}
      onAddDirectClick={() => setShowAddForm(true)}
    />
  )
}
