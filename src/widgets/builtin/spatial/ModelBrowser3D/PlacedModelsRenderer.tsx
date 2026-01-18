
import React, { Suspense, useEffect } from 'react';
import { usePlacedModels, usePlacedModelsStore } from './store/usePlacedModelsStore';
import { OptimizedModelRenderer } from './OptimizedModelRenderer';
import { PlacementPreview } from './PlacementPreview';
import { useSpatialFeedback } from '../../../../hooks/useSpatialFeedback';

export function PlacedModelsRenderer() {
    const placedModels = usePlacedModels();
    const selectedModelId = usePlacedModelsStore((s) => s.selectedModelId);
    const selectModel = usePlacedModelsStore((s) => s.selectModel);
    const feedback = useSpatialFeedback();

    // Initialize audio on first render
    useEffect(() => {
        feedback.init();
    }, [feedback]);

    return (
        <>
            <PlacementPreview feedback={feedback} />

            {placedModels.map((model) => (
                <Suspense key={model.id} fallback={null}>
                    <OptimizedModelRenderer
                        model={model}
                        selected={selectedModelId === model.id}
                        onSelect={() => selectModel(model.id)}
                    />
                </Suspense>
            ))}
        </>
    );
}
