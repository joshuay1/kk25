import { generateTableBarCharts } from "./tableBarChart.js";

let showLosers = true;
/**
 * Utility to display a number with 0 decimals, or "0" if invalid
 */
function showNumber(value) {
    if (value == null || isNaN(value)) {
        return "0";
    }
    return parseFloat(value).toLocaleString(undefined, {
        maximumFractionDigits: 0
    });
}

/**
 * Short names for 8 real groups plus "ALL_INDIVIDUALS"
 */
const shortGroupNames = {
    "NeugierInteresse":    "Neugier",
    "MenschenErreichen":   "Menschen",
    "OeffentlicherRaum":   "Raum",
    "Newcomers":           "Newcomers",
    "Kreativitaet":        "Kreativ",
    "Natur":               "Natur",
    "Brauchtum":           "Brauchtum",
    "Emotionen":           "Emotionen",
    "ALL_INDIVIDUALS":     "All Indiv."
};

/**
 * Build the main project table
 * Columns:
 *   [0]: Project ID
 *   [1]: Project name
 *   [2]: Cost (green bar => #00c473)
 *   [3..(2 + groupIDs.length)]: columns for each group + ALL_INDIVIDUALS
 *     - text => "spent (score)"
 *     - bar => (spent / cost) * 100
 *     - color => #ffa300 for real groups, #e91e63 for ALL_INDIVIDUALS
 * 
 * Also includes a "TOTAL" row showing the sum of each group's spending plus share of total group spending.
 */

/**
 * Function to generate the Budget Overview Chart.
 * Displays each group's remaining budget after subtracting spent budget.
 */
/**
 * Function to generate the Budget Overview Charts.
 * Displays:
 * - Each group's remaining budget
 * - Individuals' remaining budget
 *//**
 * Function to generate the Budget Overview Charts.
 * Displays:
 * - Each group's remaining budget
 * - Individuals' remaining budget
 */
/**
 * Function to generate the Budget Overview Charts.
 * Displays:
 * - Each group's remaining budget
 * - Individuals' remaining budget
 */
function generateBudgetChart(instance, notes) {
    let chartContainer = document.getElementById("budget-charts-container");

    // Create container if it doesn't exist
    if (!chartContainer) {
        chartContainer = document.createElement("div");
        chartContainer.id = "budget-charts-container";
        chartContainer.style.display = "flex";
        chartContainer.style.flexDirection = "column"; // Changed to column to stack charts and summary
        chartContainer.style.gap = "20px"; // Space between charts
        chartContainer.style.alignItems = "center";
        chartContainer.style.width = "100%";
        document.getElementById("budget-overview").appendChild(chartContainer);
    }

    // Create a wrapper for the charts to be side by side
    let chartsWrapper = document.getElementById("charts-wrapper");
    if (!chartsWrapper) {
        chartsWrapper = document.createElement("div");
        chartsWrapper.id = "charts-wrapper";
        chartsWrapper.style.display = "flex";
        chartsWrapper.style.gap = "20px";
        chartsWrapper.style.width = "100%";
        chartsWrapper.style.justifyContent = "center";
        chartContainer.appendChild(chartsWrapper);
    }

    // Create divs for group and individual budget charts
    let groupChartDiv = document.getElementById("group-budget-chart");
    if (!groupChartDiv) {
        groupChartDiv = document.createElement("div");
        groupChartDiv.id = "group-budget-chart";
        groupChartDiv.style.width = "600px";
        groupChartDiv.style.height = "400px";
        chartsWrapper.appendChild(groupChartDiv);
    }

    let individualChartDiv = document.getElementById("individual-budget-chart");
    if (!individualChartDiv) {
        individualChartDiv = document.createElement("div");
        individualChartDiv.id = "individual-budget-chart";
        individualChartDiv.style.width = "1200px";
        individualChartDiv.style.height = "400px";
        chartsWrapper.appendChild(individualChartDiv);
    }

    // Prevent animations when updating
    let groupChartInstance = echarts.init(groupChartDiv, null, { animation: false });
    let individualChartInstance = echarts.init(individualChartDiv, null, { animation: false });

    // --- DYNAMIC BUDGET CALCULATIONS ---
    const TOTAL_BUDGET = parseFloat(instance.meta.budget) || 380000; // Use instance budget if available
    const groupIndiRatio = parseFloat(instance.meta.groupIndiRatio) || 0.5;
    const groupBudget = TOTAL_BUDGET * groupIndiRatio;
    const individualBudget = TOTAL_BUDGET * (1 - groupIndiRatio);
    const groupWeights = instance.groupWeights || {};
    const individualVoters = Object.keys(notes.leftoverInd || {}).length;

    // Distribute the group budget proportionally based on group weights
    let sumGroupWeights = Object.values(groupWeights).reduce((a, b) => a + b, 0);
    let initialGroupBudgets = {};
    if (sumGroupWeights > 0) {
        for (let g in groupWeights) {
            initialGroupBudgets[g] = (groupWeights[g] / sumGroupWeights) * groupBudget;
        }
    }

    // --- GROUP SPENT BUDGET CHART ---
    let groupNames = Object.keys(groupWeights);
    let groupSpentBudgets = groupNames.map(g => Math.round((notes.initialGroup[g] || 0) - (notes.leftoverGroup[g] || 0)));

    // Calculate total group spending
    const totalGroupSpending = groupSpentBudgets.reduce((sum, current) => sum + current, 0);

    // Collect and rank projects each group spent budget on
    let groupProjectSpending = {};
    for (let g of groupNames) {
        groupProjectSpending[g] = [];
        for (let projId in instance.projects) {
            if (notes.spentByGroupOnProject[projId] && notes.spentByGroupOnProject[projId][g] > 0) {
                let projName = instance.projects[projId].name || `Project ${projId}`;
                let amountSpent = Math.round(notes.spentByGroupOnProject[projId][g]);
                groupProjectSpending[g].push({ name: projName, amount: amountSpent });
            }
        }
        groupProjectSpending[g].sort((a, b) => b.amount - a.amount);
    }
    let groupChartOption = {
        title: { 
            text: `Gruppenbudgetnutzung`,
            left: "center", 
            textStyle: { fontSize: 18 } 
        },
        tooltip: { 
            trigger: "axis", 
            axisPointer: { type: "shadow" },
            formatter: function (params) {
                let groupName = params[0].name;
                let index = params[0].dataIndex;
                let spentBudget = groupSpentBudgets[index];
    
                // Get spending information
                let spendingInfo = groupProjectSpending[groupName] || [];
                let spendingText = spendingInfo.length > 0
                    ? spendingInfo.map(s => `${s.name}: ${s.amount}`).join("<br>")
                    : "Keine Ausgaben";
    
                // Get voting information
                let votingInfo = [];
                if (instance.rawVotesGroups && instance.rawVotesGroups[groupName]) {
                    for (let projId in instance.rawVotesGroups[groupName]) {
                        let score = instance.rawVotesGroups[groupName][projId];
                        if (score > 0) {
                            let projName = instance.projects[projId]?.name || `Project ${projId}`;
                            votingInfo.push({ name: projName, score: score });
                        }
                    }
                    // Sort by score (highest first)
                    votingInfo.sort((a, b) => b.score - a.score);
                }
    
                let votingText = votingInfo.length > 0
                    ? votingInfo.map(v => `${v.name}: ${v.score} Punkte`).join("<br>")
                    : "Keine Stimmen";
    
                return `<div style="max-width: 300px; max-height: 400px; overflow-y: auto; word-wrap: break-word; white-space: normal; margin-bottom: 3px;">
                        <b>${groupName}</b><br>
                        <b>Ausgegebenes Budget:</b> ${spentBudget} <br>
                        <hr style="margin: 5px 0; border-color: rgba(255,255,255,0.2);">
                        <b>Abgegebene Stimmen:</b><br> ${votingText}<br>
                        <hr style="margin: 5px 0; border-color: rgba(255,255,255,0.2);">
                        <b>Verwendet für:</b><br> ${spendingText}
                        </div>`;
            },
            enterable: true,
            confine: true
        },
        grid: { left: "8%", right: "8%", bottom: "8%", containLabel: true },
        animation: false,
        xAxis: {
            type: "category",
            data: groupNames,
            axisLabel: { interval: 0, rotate: 30, fontSize: 14 }
        },
        yAxis: {
            type: "value",
            min: 0,
            max: Math.max(...Object.values(initialGroupBudgets)) + 5000,
            axisLabel: { fontSize: 14 }
        },
        series: [
            {
                name: "Anfangsbudget",
                type: "bar",
                data: groupNames.map(g => Math.round(initialGroupBudgets[g])),
                itemStyle: { color: "#d3d3d3" }, // Graue Balken für Anfangsbudget
                barWidth: "80%",
                barGap: "-100%" // Überlappende Balken
            },
            {
                name: "Ausgegebenes Budget",
                type: "bar",
                data: groupSpentBudgets,
                itemStyle: { color: "rgb(255, 163, 0)" },
                barWidth: "80%",
                label: {
                    show: true, position: "top", fontSize: 14, color: "#000", formatter: "{c}"
                }
            }
        ]
    };
    

    groupChartInstance.setOption(groupChartOption, { notMerge: true });

    // --- INDIVIDUAL BUDGET USAGE CHART ---
    let individualInitialBudgets = {};
    let initialIndBudget = individualVoters > 0 ? (individualBudget / individualVoters) : 0;

    // Assign each voter's initial budget
    Object.keys(notes.leftoverInd).forEach(voter => {
        individualInitialBudgets[voter] = notes.initialInd[voter] || initialIndBudget;
    });

    // Calculate spent budget
    let individualSpentBudgets = Object.keys(notes.leftoverInd).map(voter => {
        const initial = notes.initialInd[voter] || 0;
        const leftover = notes.leftoverInd[voter] || 0;
        return Math.round(initial - leftover);
    });

    // Calculate total individual spending
    const totalIndividualSpending = individualSpentBudgets.reduce((sum, current) => sum + current, 0);

    let voterLabels = Object.keys(notes.leftoverInd).map((_, i) => `Voter ${i + 1}`);

    // Collect and rank projects each individual spent budget on
    let individualProjectSpending = {};
    Object.keys(notes.leftoverInd).forEach(voter => {
        individualProjectSpending[voter] = [];

        if (notes.spentByIndividualOnProject) {
            for (let projId in notes.spentByIndividualOnProject) {
                let projSpending = notes.spentByIndividualOnProject[projId];
                if (projSpending && projSpending[voter] > 0) {
                    let projName = instance.projects[projId]?.name || `Project ${projId}`;
                    let amountSpent = Math.round(projSpending[voter]);
                    individualProjectSpending[voter].push({ name: projName, amount: amountSpent });
                }
            }
        }

        individualProjectSpending[voter].sort((a, b) => b.amount - a.amount);
    });
    // Aktualisierte Tooltip-Logik
    let individualChartOption = {
        title: { text: "Individuelle Budgetnutzung", left: "center", textStyle: { fontSize: 18 } },
        tooltip: { 
            trigger: "axis", 
            axisPointer: { type: "shadow" },
            formatter: function (params) {
                let voterIndex = params[0].dataIndex;
                let voterKey = Object.keys(notes.leftoverInd)[voterIndex];
                let spentBudget = individualSpentBudgets[voterIndex];
    
                // Get spending information
                let spendingInfo = individualProjectSpending[voterKey] || [];
                let spendingText = spendingInfo.length > 0
                    ? spendingInfo.map(s => `${s.name}: ${s.amount}`).join("<br>")
                    : "Keine Ausgaben";
    
                // Get voting information
                let votingInfo = [];
                console.log(instance.rawVotesIndividuals)
                if (instance.rawVotesIndividuals && instance.rawVotesIndividuals[voterKey]) {
                    for (let projId in instance.rawVotesIndividuals[voterKey]) {
                        let score = instance.rawVotesIndividuals[voterKey][projId];
                        if (score > 0) {
                            let projName = instance.projects[projId]?.name || `Project ${projId}`;
                            votingInfo.push({ name: projName, score: score });
                        }
                    }
                    // Sort by score (highest first)
                    votingInfo.sort((a, b) => b.score - a.score);
                }
    
                let votingText = votingInfo.length > 0
                    ? votingInfo.map(v => `${v.name}: ${v.score} Punkte`).join("<br>")
                    : "Keine Stimmen";

                return `<div style="max-width: 300px; max-height: 400px; overflow-y: auto;word-wrap: break-word; white-space: normal; margin-bottom: 3px;">
                        <b>${voterLabels[voterIndex]}</b><br>
                        <b>Ausgegebenes Budget:</b> ${spentBudget} <br>
                        <hr style="margin: 5px 0; border-color: rgba(255,255,255,0.2);">
                        <b>Abgegebene Stimmen:</b><br> ${votingText}<br>
                        <hr style="margin: 5px 0; border-color: rgba(255,255,255,0.2);">
                        <b>Verwendet für:</b><br> ${spendingText}
                        </div>`;
            },
            enterable: true,
            confine: true
        },        
        animation: false,
        xAxis: {
            type: "category",
            data: voterLabels,
            axisLabel: { interval: 0, rotate: 30, fontSize: 10 }
        },
        yAxis: {
            type: "value",
            min: 0,
            max: initialIndBudget + 500
        },
        series: [
            {
                name: "Anfangsbudget",
                type: "bar",
                data: voterLabels.map(() => Math.round(initialIndBudget)),
                itemStyle: { color: "#d3d3d3" }, // Grauer Balken für Anfangsbudget
                barWidth: "80%",
                barGap: "-100%" // Überlappende Balken
            },
            {
                name: "Ausgegebenes Budget",
                type: "bar",
                data: individualSpentBudgets,
                itemStyle: { color: "rgb(233, 30, 99)" },
                barWidth: "80%",
                label: {
                    show: true, position: "top", fontSize: 12, color: "#000", formatter: "{c}"
                }
            }
        ]
    };
    individualChartInstance.setOption(individualChartOption, { notMerge: true });

    // Calculate total overall spending
    const totalOverallSpending = totalGroupSpending + totalIndividualSpending;
    
    // Create a summary box for totals
    let summaryDiv = document.getElementById("budget-summary");
    if (!summaryDiv) {
        summaryDiv = document.createElement("div");
        summaryDiv.id = "budget-summary";
        summaryDiv.style.width = "80%";
        summaryDiv.style.padding = "15px";
        summaryDiv.style.margin = "10px 0";
        summaryDiv.style.backgroundColor = "#f5f5f5";
        summaryDiv.style.borderRadius = "8px";
        summaryDiv.style.boxShadow = "0 2px 4px rgba(0,0,0,0.1)";
        summaryDiv.style.textAlign = "center";
        chartContainer.appendChild(summaryDiv);
    }

    // Update the summary content
    summaryDiv.innerHTML = `
    <h3 style="margin-top: 0; color: #333;">Budgetübersicht</h3>
    <div style="display: flex; justify-content: space-around; align-items: center; flex-wrap: wrap;">
        <div style="padding: 10px; min-width: 200px;">
            <span style="font-weight: bold; color: rgb(255, 163, 0); font-size: 28px;">
                Gruppen: ${totalGroupSpending.toLocaleString()}
            </span>
            <span style="display: block; color: #666; font-size: 24px;">
                (${Math.round((totalGroupSpending / totalOverallSpending) * 100)}% des gesamten Budgets ausgegeben)
            </span>
        </div>
        <div style="padding: 10px; min-width: 200px;">
            <span style="font-weight: bold; color: rgb(233, 30, 99); font-size: 28px;">
                Einzelpersonen: ${totalIndividualSpending.toLocaleString()}
            </span>
            <span style="display: block; color: #666; font-size: 24px;">
                (${Math.round((totalIndividualSpending / totalOverallSpending) * 100)}% des gesamten Budgets ausgegeben)
            </span>
        </div>
        <div style="padding: 10px; min-width: 200px;">
            <span style="font-weight: bold; color: #2196F3; font-size: 28px;">
                Insgesamt ausgegeben: ${totalOverallSpending.toLocaleString()}
            </span>
            <span style="display: block; color: #666; font-size: 24px;">
                (${Math.round((totalOverallSpending / TOTAL_BUDGET) * 100)}% des Gesamtbudgets)
            </span>
        </div>
    </div>
`;

}

function buildProjectTable(table, instance, winners, notes, includeLosers = true) {
    // 1) Data references
    const rawVotesGroups = instance.rawVotesGroups || {};
    const spentByGroupOnProject = notes.spentByGroupOnProject || {};
    const spentByAllInd = notes.spentByAllIndividualsOnProject || {};
    const scoreByAllInd = notes.allIndividualsScore || {};
    const rawVotesIndividuals = instance.rawVotesIndividuals || {};
    
    // 2) Gather group IDs and add "ALL_INDIVIDUALS"
    let groupIDs = Object.keys(rawVotesGroups).sort();
    let realGroupIDs = [...groupIDs];
    groupIDs.push("ALL_INDIVIDUALS");

    // 3) Compute individual aggregates:
    //    "Ind. Punkte" = sum of rawVotesIndividuals scores per project
    //    "Ind. Stimmen" = count of individuals who gave a positive vote (to be shown in parentheses)
    let projectIndividualPoints = {};
    let projectIndividualCount = {};
    let maxIndividualPoints = 0;
    for (let projId in instance.projects) {
        let sumPoints = 0;
        let countVoters = 0;
        for (let i in rawVotesIndividuals) {
            let val = rawVotesIndividuals[i][projId] || 0;
            sumPoints += val;
            if (val > 0) countVoters++;
        }
        projectIndividualPoints[projId] = sumPoints;
        projectIndividualCount[projId] = countVoters;
        if (sumPoints > maxIndividualPoints) {
            maxIndividualPoints = sumPoints;
        }
    }

    // 4) Compute group votes ("Gr. Stimmen")
    let projectGroupVotes = {};
    let maxGroupVotes = 0;
    for (let projId in instance.projects) {
        let sumGroupVotes = 0;
        for (let g of realGroupIDs) {
            if (rawVotesGroups[g] && rawVotesGroups[g][projId] != null) {
                sumGroupVotes += rawVotesGroups[g][projId];
            }
        }
        projectGroupVotes[projId] = sumGroupVotes;
        if (sumGroupVotes > maxGroupVotes) {
            maxGroupVotes = sumGroupVotes;
        }
    }

    // 5) Compute aggregated Score (group votes + individual points)
    let projectAggregatedScores = {};
    let maxAggregatedScore = 0;
    for (let projId in instance.projects) {
        let agg = projectGroupVotes[projId] + projectIndividualPoints[projId];
        projectAggregatedScores[projId] = agg;
        if (agg > maxAggregatedScore) {
            maxAggregatedScore = agg;
        }
    }
    // (We display raw integer scores, without further normalization.)

    // 6) Setup table styles and default sorting.
    table.dataset.sortable = "true";
    table.dataset.sortDefault = "7,desc"; // Score is column index 7 in the new layout
    table.style.tableLayout = "fixed";
    table.style.width = "100%";

    // 7) Build header with 9 columns:
    // Columns: 0: ID, 1: Titel, 2: Kosten, 3: Gr. Budget, 4: Gr. Stimmen, 5: Ind. Budget, 6: Ind. Punkte, 7: Score, 8: Gewählt
    const thead = document.createElement("thead");
    const headerRow = document.createElement("tr");
    const headers = [
        "ID", "Titel", "Kosten",
        "Gr. Budget", "Gr. Stimmen",
        "Ind. Budget", "Ind. Punkte",
        "Score", "Gewählt"
    ];
    headers.forEach(headerText => {
        const th = document.createElement("th");
        th.textContent = headerText;
        th.style.textAlign = "left";
        if (headerText === "Titel") {
            th.style.width = "30%";
        } else {
            th.style.width = "8%";
        }
        headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);

    // 8) Determine which projects to display
    let projectsToShow;
    if (includeLosers) {
        projectsToShow = Object.keys(instance.projects)
            .sort((a, b) => projectAggregatedScores[b] - projectAggregatedScores[a]);
    } else {
        projectsToShow = winners;
    }

    // 9) Totals initialization
    const groupSpentTotals = {};
    const groupVotesTotals = {};
    let totalSelectedCost = 0;
    let totalIndCountAll = 0;
    let totalIndPointsAll = 0;
    for (let g of groupIDs) {
        groupSpentTotals[g] = 0;
        if (g !== "ALL_INDIVIDUALS") {
            groupVotesTotals[g] = 0;
        }
    }
    let overallMaxCost = 0;
    for (let projId of projectsToShow) {
        const projectCost = parseFloat(instance.projects[projId].cost) || 0;
        if (projectCost > overallMaxCost) {
            overallMaxCost = projectCost;
        }
    }

    // 10) Build table body
    const tbody = document.createElement("tbody");
    table.appendChild(tbody);
    const colCount = 9; // Total columns as defined above

    for (let projId of projectsToShow) {
        let project = instance.projects[projId];
        let costVal = parseFloat(project.cost) || 0;
        let isWinner = winners.includes(projId);
        let row = document.createElement("tr");
        if (isWinner) {
            row.classList.add("winner-row");
            row.style.backgroundColor = "black";
            row.style.color = "white";
            totalSelectedCost += costVal;
        }
        const rowCells = [];
        for (let i = 0; i < colCount; i++) {
            const td = document.createElement("td");
            td.style.textAlign = "left";
            td.style.width = (i === 1) ? "30%" : "8%";
            rowCells.push(td);
        }
        // Column 0: ID
        rowCells[0].textContent = projId;
        // Column 1: Titel
        rowCells[1].textContent = project.name || "";
        rowCells[1].style.fontWeight = "600";
        rowCells[1].style.fontSize = "1.3rem";
        // Column 2: Kosten (with bar chart)
        rowCells[2].textContent = showNumber(costVal);
        rowCells[2].dataset.sortValue = costVal;
        rowCells[2].dataset.value = overallMaxCost > 0 ? (costVal / overallMaxCost) * 100 : 0;
        rowCells[2].style.position = "relative";
        rowCells[2].dataset.barColor = "#00c473";
        // Column 3: Gr. Budget – show only percentage (group spending / cost)
        let sumRealGroupsSpent = 0;
        for (let g of realGroupIDs) {
            let spent = 0;
            if (spentByGroupOnProject[projId] && spentByGroupOnProject[projId][g] != null) {
                spent = spentByGroupOnProject[projId][g];
            }
            sumRealGroupsSpent += spent;
            groupSpentTotals[g] += spent;
        }
        let grBudgetPercent = costVal > 0 ? Math.round((sumRealGroupsSpent / costVal) * 100) : 0;
        rowCells[3].textContent = grBudgetPercent + "%";
        rowCells[3].dataset.sortValue = grBudgetPercent;
        // Column 4: Gr. Stimmen – aggregated group votes (with bar chart)
        let sumRealGroupsVotes = 0;
        for (let g of realGroupIDs) {
            let votes = 0;
            if (rawVotesGroups[g] && rawVotesGroups[g][projId] != null) {
                votes = rawVotesGroups[g][projId];
            }
            sumRealGroupsVotes += votes;
            groupVotesTotals[g] = (groupVotesTotals[g] || 0) + votes;
        }
        rowCells[4].textContent = showNumber(sumRealGroupsVotes);
        rowCells[4].dataset.sortValue = sumRealGroupsVotes;
        rowCells[4].dataset.value = maxGroupVotes > 0 ? (sumRealGroupsVotes / maxGroupVotes) * 100 : 0;
        rowCells[4].dataset.barColor = "#ffa300";
        rowCells[4].style.position = "relative";
        // Column 5: Ind. Budget – show only percentage (individual spending / cost)
        let indSpent = spentByAllInd[projId] || 0;
        let indBudgetPercent = costVal > 0 ? Math.round((indSpent / costVal) * 100) : 0;
        rowCells[5].textContent = indBudgetPercent + "%";
        rowCells[5].dataset.sortValue = indBudgetPercent;
        // Column 6: Ind. Punkte – show sum of individual raw scores with voter count in parentheses (with bar chart)
        let indPoints = projectIndividualPoints[projId] || 0;
        let indCount = projectIndividualCount[projId] || 0;
        rowCells[6].textContent = showNumber(indPoints) + " (" + showNumber(indCount) + ")";
        rowCells[6].dataset.sortValue = indPoints;
        rowCells[6].dataset.value = maxIndividualPoints > 0 ? (indPoints / maxIndividualPoints) * 100 : 0;
        rowCells[6].dataset.barColor = "#e91e63";
        rowCells[6].style.position = "relative";
        // Column 7: Score – aggregated score (group votes + individual points), integer with bar chart (same colour as Kosten)
        let scoreInt = Math.round(projectAggregatedScores[projId]);
        rowCells[7].textContent = scoreInt;
        rowCells[7].dataset.sortValue = scoreInt;
        rowCells[7].dataset.value = maxAggregatedScore > 0 ? (scoreInt / maxAggregatedScore) * 100 : 0;
        rowCells[7].dataset.barColor = "#00c473";
        rowCells[7].style.textAlign = "center";
        // Column 8: Gewählt – checkmark if winner
        rowCells[8].textContent = isWinner ? "✅" : "";
        rowCells[8].style.textAlign = "center";

        row.append(...rowCells);
        tbody.appendChild(row);
        if (isWinner) {
            totalIndCountAll += indCount;
            totalIndPointsAll += indPoints;
        }
    }

    // TOTALS ROW
    const totalRow = document.createElement("tr");
    totalRow.classList.add("total-row");
    totalRow.dataset.nosort = "true";
    totalRow.style.fontWeight = "bold";
    let totalCells = [];
    for (let c = 0; c < 9; c++) {
        const td = document.createElement("td");
        td.style.textAlign = "left";
        totalCells.push(td);
    }
    totalCells[0].textContent = "TOTAL";
    totalCells[1].textContent = "";
    totalCells[2].textContent = showNumber(totalSelectedCost);
    totalCells[2].dataset.sortValue = totalSelectedCost;
    totalCells[2].dataset.value = overallMaxCost > 0 ? (totalSelectedCost / overallMaxCost) * 100 : 0;
    totalCells[2].dataset.barColor = "#00c473";
    totalCells[2].style.position = "relative";

    let sumRealGroups = 0;
    let sumIndividuals = groupSpentTotals["ALL_INDIVIDUALS"] || 0;
    for (let g of groupIDs) {
        if (g !== "ALL_INDIVIDUALS") {
            sumRealGroups += groupSpentTotals[g];
        }
    }
    let sumTotal = sumRealGroups + sumIndividuals;
    let allGroupTotals = {};
    for (let g of groupIDs) {
        let spentTotal = groupSpentTotals[g];
        let percent = sumTotal > 0 ? (spentTotal / sumTotal) * 100 : 0;
        let votesTotal = 0;
        if (g === "ALL_INDIVIDUALS") {
            votesTotal = Object.values(projectIndividualPoints).reduce((a, b) => a + b, 0);
        } else {
            votesTotal = groupVotesTotals[g] || 0;
        }
        allGroupTotals[g] = { spent: spentTotal, percent: Math.round(percent), votes: votesTotal };
    }
    totalCells[3].textContent = showNumber(sumRealGroups) + " (" + Math.round((sumRealGroups / totalSelectedCost) * 100) + "%)";
    totalCells[3].dataset.groupTotals = JSON.stringify(allGroupTotals);
    totalCells[3].dataset.value = sumTotal > 0 ? (sumRealGroups / sumTotal) * 100 : 0;
    totalCells[3].dataset.barColor = "#ffa300";
    totalCells[3].style.position = "relative";

    totalCells[4].textContent = showNumber(Object.values(groupVotesTotals).reduce((a, b) => a + b, 0));
    totalCells[4].dataset.value = 100;
    totalCells[4].dataset.barColor = "#ffa300";
    totalCells[4].style.position = "relative";

    totalCells[5].textContent = showNumber(sumIndividuals) + " (" + Math.round((sumIndividuals / totalSelectedCost) * 100) + "%)";
    totalCells[5].dataset.value = sumTotal > 0 ? (sumIndividuals / sumTotal) * 100 : 0;
    totalCells[5].dataset.barColor = "#e91e63";
    totalCells[5].style.position = "relative";

    totalCells[6].textContent = showNumber(totalIndCountAll);
    totalCells[6].dataset.value = 100;
    totalCells[6].style.position = "relative";

    totalCells[7].textContent = showNumber(totalIndPointsAll);
    totalCells[7].dataset.barColor = "#e91e63";
    totalCells[7].style.position = "relative";

    totalCells[8].textContent = "";
    totalRow.append(...totalCells);
    tbody.appendChild(totalRow);

    // Keep table sortable with pinned total row
    table.addEventListener("click", (ev) => {
        const th = ev.target.closest("th");
        if (!th) return;
        const tb = table.querySelector("tbody");
        const trTotal = tb.querySelector(".total-row");
        if (trTotal) tb.removeChild(trTotal);
        if (typeof Sortable !== "undefined" && Sortable.initTable) {
            Sortable.initTable(table);
        }
        if (trTotal) tb.appendChild(trTotal);
    });

    if (typeof initBarCharts === "function") {
        initBarCharts();
    }
}

// function showNumber(n) {
//     if (!n || isNaN(n)) return "0";
//     return parseInt(n, 10).toLocaleString();
// }




function makeTableSortableWithTotal(table) {
    // We'll do an event listener on the table's click of header
    // so the final row is not included in the sort.
    const tbody    = table.querySelector('tbody');
    
    table.addEventListener('click', (e) => {
        const header = e.target.closest('th');
        if (!header) return; // not a header click

        // find final row with .total-row
        const totalRow = tbody.querySelector('.total-row');
        if (!totalRow) return;

        // remove total row from DOM before sorting
        tbody.removeChild(totalRow);

        // run the sorting from Sortable
        // Sortable library typically triggers on the same event,
        // so we briefly re-init to ensure it sorts.
        Sortable.initTable(table);

        // re-append total row
        tbody.appendChild(totalRow);
    });
}

/**
 * Build usage table for groups + aggregated individuals
 */

function buildBudgetUsageTable(instance, notes) {
    if (!notes.leftoverGroup || !notes.initialGroup || !notes.leftoverInd || !notes.initialInd) {
        return null;
    }
    console.log(instance, notes);
    
    let usageTable = document.createElement("table");
    usageTable.classList.add("sortable-theme-light");
    usageTable.dataset.sortable = "true";
    usageTable.style.tableLayout = "fixed";
    usageTable.style.width = "100%";

    // Build header with 4 columns in German.
    let thead = document.createElement("thead");
    let headerRow = document.createElement("tr");
    
    const headers = ["Akteur", "Projekte", "Ausgegeben", "% Ausgegeben"];
    headers.forEach((h, index) => {
        let th = document.createElement("th");
        th.textContent = h;
        th.style.textAlign = "left";

        // Column width adjustments
        if (index === 1) { 
            th.style.width = "50%"; // Projects take up 50% of the table width
        } else if (index === 2 || index === 3) { 
            th.style.width = "5%"; // Spent and % Spent take up only 8%
        } else {
            th.style.width = "15%"; // Actor column takes remaining space
        }

        headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    usageTable.appendChild(thead);

    // Calculate overall totals.
    let allSpentSum = 0;
    let usageRows = [];

    // For each real group.
    for (let g in notes.leftoverGroup) {
        let init = notes.initialGroup[g] || 0;
        let left = notes.leftoverGroup[g] || 0;
        let spent = init - left;
        
        // Determine which projects this group funded.
        let fundedProjects = [];
        for (let projId in instance.projects) {
            if (notes.spentByGroupOnProject[projId] &&
                notes.spentByGroupOnProject[projId][g] &&
                parseFloat(notes.spentByGroupOnProject[projId][g]) > 0) {
                let projName = instance.projects[projId].name || "";
                fundedProjects.push(projName.substring(0, 10));
            }
        }

        usageRows.push({
            actor: shortGroupNames[g] || g,
            spent,
            projects: fundedProjects.join(", ")
        });
        allSpentSum += spent;
    }

    // For aggregated individuals.
    let spentInd = 0;
    let countInd = Object.keys(notes.leftoverInd).length;
    
    if (countInd > 0) {
        let initialSum = 0, leftoverSum = 0;
        for (let i in notes.leftoverInd) {
            initialSum += notes.initialInd[i] || 0;
            leftoverSum += notes.leftoverInd[i] || 0;
        }
        spentInd = initialSum - leftoverSum;
    }

    // Determine funded projects by individuals.
    let fundedProjectsInd = [];
    for (let projId in instance.projects) {
        if (notes.spentByAllIndividualsOnProject[projId] &&
            parseFloat(notes.spentByAllIndividualsOnProject[projId]) > 0) {
            let projName = instance.projects[projId].name || "";
            fundedProjectsInd.push(projName.substring(0, 10));
        }
    }
    
    usageRows.push({
        actor: `Alle Individuen (${countInd})`,
        spent: spentInd,
        projects: fundedProjectsInd.join(", ")
    });
    allSpentSum += spentInd;

    // Build table body.
    let tbody = document.createElement("tbody");
    
    for (let rowData of usageRows) {
        let row = document.createElement("tr");

        let actorTd = document.createElement("td");
        actorTd.style.textAlign = "left";
        actorTd.textContent = rowData.actor;
        row.appendChild(actorTd);

        let projectsTd = document.createElement("td");
        projectsTd.style.textAlign = "left";
        projectsTd.style.width = "50%";
        projectsTd.textContent = rowData.projects;
        row.appendChild(projectsTd);

        let spentTd = document.createElement("td");
        spentTd.style.textAlign = "left";
        spentTd.style.width = "8%";
        spentTd.textContent = showNumber(rowData.spent);
        spentTd.dataset.sortValue = rowData.spent;
        row.appendChild(spentTd);

        let percentSpentTd = document.createElement("td");
        percentSpentTd.style.textAlign = "left";
        percentSpentTd.style.width = "8%";
        let pctSpent = allSpentSum > 0 ? (rowData.spent / allSpentSum) * 100 : 0;
        percentSpentTd.textContent = `${Math.round(pctSpent)}%`;
        percentSpentTd.dataset.value = pctSpent;
        row.appendChild(percentSpentTd);

        tbody.appendChild(row);
    }
    
    usageTable.appendChild(tbody);

    // Initialize sorting for usage table.
    Sortable.initTable(usageTable);

    // Apply bar charts to the percentage columns: % Ausgegeben
    generateTableBarCharts({
        tableElement: usageTable,
        columnIndex: 3,  // % Spent (column index adjusted for new structure)
        barWidth: 80,
        barColor: "#ffa300",
        textColor: "#000",
        forceLabelInside: true
    });

    return usageTable;
}
export function displayResults(instance, { winners, notes }) {
    const resultsDiv = document.getElementById("results-section");
    
    // First check if we already have a table - if so, just add a loading class to it
    // instead of completely removing it during recalculation
    const existingTable = document.getElementById("winning-projects-table");
    if (existingTable) {
        existingTable.classList.add("loading");
    }
    
    // Instead of clearing the entire resultsDiv, we'll selectively update or create elements
    
    // Update or create description
    let description = resultsDiv.querySelector("p");
    if (!description) {
        description = document.createElement("p");
        resultsDiv.appendChild(description);
    }
    description.innerHTML = `    
    <div id="page-description" style="margin: 20px 0; font-family: sans-serif; line-height: 1.5;">
    <h3>Ergebnisübersicht – Methode der Gleichen Anteile für hybride Abstimmungen</h3>
    <p>
      Diese Seite präsentiert die Ergebnisse der Methode der Gleichen Anteile, bei der das Budget fair zwischen Gruppenvoten und Einzelstimmen aufgeteilt wird. Dabei werden die Stimmen der Gruppen nach ihrer festgelegten Wichtigkeit gewichtet, während alle Einzelstimmen gleich behandelt werden. In der Tabelle zeigt die Spalte „Gr. Budget“ den prozentualen Anteil der Kosten, der von den Gruppen gedeckt wird, und „Gr. Stimmen“ fasst die abgegebenen Punkte der Gruppen zusammen. Für die Einzelstimmen gibt die Spalte „Ind. Budget“ den prozentualen Anteil an, den die Einzelstimmen beitragen, und in der Spalte „Ind. Punkte“ werden die insgesamt vergebenen Punkte angezeigt – in Klammern steht dabei die Anzahl der Personen, die dem Projekt zugestimmt haben. Der aggregierte Score, der Gruppenvotes und individuelle Punkte kombiniert. Für weitere Informationen oder Rückfragen wenden Sie sich bitte an Joshua Yang von der ETH Zürich (joyang@ethz.ch).
    </p>
  </div>
  
`;
    description.style.marginBottom = "15px";
    
    // Update or create stats list
    let statsList = resultsDiv.querySelector("ul");
    if (!statsList) {
        statsList = document.createElement("ul");
        resultsDiv.appendChild(statsList);
    } else {
        statsList.innerHTML = ""; // Clear just the stats list
    }
    
    // Add stats to the list
    let li = document.createElement("li");
    li.innerHTML = `<strong>Anzahl der gewählten Projekte:</strong> ${winners.length}`;
    statsList.appendChild(li);
    
    // Gesamtkosten der ausgewählten Projekte
    li = document.createElement("li");
    let totalCost = notes.stats?.totalCost || 0;
    let avgCost = winners.length > 0 ? Math.round(totalCost / winners.length) : 0;
    li.innerHTML = `<strong>Gesamtkosten der gewählten Projekte:</strong> ${showNumber(totalCost)} (Durchschnitt: ${showNumber(avgCost)})`;
    statsList.appendChild(li);
    
    // Create or update the main project table
    let table;
    if (existingTable) {
        table = existingTable;
        table.innerHTML = ""; // Clear just the table contents
    } else {
        table = document.createElement("table");
        table.id = "winning-projects-table";
        resultsDiv.appendChild(table);
    }
    
    // Remove loading class if it was added
    table.classList.remove("loading");
    
    // Build the table with the new data
    buildProjectTable(table, instance, winners, notes, showLosers);
    
    // Apply bar charts
    let groupCount = Object.keys(instance.rawVotesGroups || {}).length + 1;
    applyBarCharts(table, groupCount);
    
    // Make the table sortable, ignoring the total row
    Sortable.initTable(table);
    makeTableSortableWithTotal(table); // ensures total row won't move
    
    // Check if the show/hide losers checkbox already exists
    let existingCheckbox = document.getElementById("show-losers-cb");
    if (!existingCheckbox) {
        // Create the checkbox only if it doesn't exist
        let label = document.createElement("label");
        label.style.marginBottom = "8px";
        let checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.id = "show-losers-cb";
        checkbox.style.marginRight = "5px";
        checkbox.checked = showLosers;
        checkbox.addEventListener("change", () => {
            showLosers = checkbox.checked;
            displayResults(instance, { winners, notes });
        });
        label.appendChild(checkbox);
        label.appendChild(document.createTextNode("Show losing projects"));
        resultsDiv.appendChild(label);
    } else {
        // Update the existing checkbox state
        existingCheckbox.checked = showLosers;
    }
    
    // XLSX/CSV downloads
    table.style.marginBottom = "5px";
    let xlsxBtn = document.createElement("a");
    xlsxBtn.href = "#";
    xlsxBtn.textContent = "Download .xlsx";
    xlsxBtn.style.marginRight = "10px";
    xlsxBtn.addEventListener("click", (e) => {
        e.preventDefault();
        let wb = XLSX.utils.table_to_book(table, { sheet: "Projects" });
        XLSX.writeFile(wb, "projects.xlsx");
    });
    resultsDiv.appendChild(xlsxBtn);

    let csvBtn = document.createElement("a");
    csvBtn.href = "#";
    csvBtn.textContent = "Download .csv";
    csvBtn.addEventListener("click", (e) => {
        e.preventDefault();
        let wb = XLSX.utils.table_to_book(table);
        XLSX.writeFile(wb, "projects.csv");
    });
    resultsDiv.appendChild(csvBtn);
    
    // Update budget charts
    const budgetOverviewDiv = document.getElementById("budget-overview");
    budgetOverviewDiv.innerHTML = "";  // Clear previous charts
    generateBudgetChart(instance, notes);
    updateBudgetUsageDisplay(instance, notes);
    
    // Update budget usage table
    const budgetUsageDiv = document.getElementById("budget-usage");
    budgetUsageDiv.innerHTML = "";  // Clear previous table
    let usageTbl = buildBudgetUsageTable(instance, notes);
    if (usageTbl) {
        usageTbl.style.marginTop = "20px";
        usageTbl.style.marginBottom = "20px";
        let usageH3 = document.createElement("h3");
        usageH3.innerText = "Unterstützte Projekte";
        budgetUsageDiv.appendChild(usageH3);
        budgetUsageDiv.appendChild(usageTbl);
        Sortable.initTable(usageTbl);
    }
}

function updateBudgetDisplay(totalBudget, totalCost) {
    const budgetOutput = document.querySelector('output[for="totalBudget"]');
    
    if (budgetOutput) {
        const formattedCost = parseInt(totalCost || 0).toLocaleString();
        budgetOutput.innerHTML = `<span style="font-weight: bold; font-size: 2em;">${formattedCost}</span>`;
    }
}

// Funktion zur Aktualisierung der Budgetanzeige nach der Berechnung der Ergebnisse
function updateBudgetUsageDisplay(instance, notes) {
    if (!notes || !notes.stats) return;
    
    const totalCost = notes.stats.totalCost || 0;
    const fixedMaxBudget = 380000;
    const percentUsed = Math.round((totalCost / fixedMaxBudget) * 100);

    updateBudgetDisplay(document.getElementById('totalBudget').value, totalCost);
    
    // Aktualisieren des Budget-Titels mit der Prozentanzeige
    const budgetLabel = document.querySelector('[data-field="totalBudget"] h2');
    if (budgetLabel) {
        budgetLabel.innerHTML = `Verwendetes Budget <br><span style="font-weight: normal; font-size: 0.8em; color: ${percentUsed > 100 ? '#c00' : '#666'};">${percentUsed}% von ${fixedMaxBudget}</span>`;
    }
    
    // Fortschrittsbalken für die Budgetnutzung aktualisieren
    const usageBar = document.getElementById('budget-usage-bar');
    if (usageBar) {
        usageBar.style.width = `${Math.min(100, percentUsed)}%`;
        usageBar.style.backgroundColor = percentUsed > 105 ? '#ff6b6b' : '#00c473';
    }
}

/**
 * This function applies the bar charts to the table
 * - cost col => index=2 => #00c473
 * - group columns => #ffa300, except "ALL_INDIVIDUALS" => #e91e63
 */
function applyBarCharts(table, groupCount) {
    // column 2 => cost => #00c473
    generateTableBarCharts({
        tableElement: table,
        columnIndex: 2,
        barWidth: 100,
        barColor: "#00c473",
        textColor: "#000",
        forceLabelInside: true
    });

    // group columns => from col=3..(2+groupCount-1) => #ffa300
    // last column => #e91e63
    let firstGroupCol = 3;
    let lastGroupCol  = 3 + groupCount; // inclusive

    // real group columns => 3..(lastGroupCol-1)
    for (let col = firstGroupCol; col < lastGroupCol; col++) {
        generateTableBarCharts({
            tableElement: table,
            columnIndex: col,
            barWidth: 100,
            barColor: "#ffa300", // default for real groups
            textColor: "#000",
            forceLabelInside: true
        });
    }

    // final column => #e91e63
    generateTableBarCharts({
        tableElement: table,
        columnIndex: lastGroupCol,
        barWidth: 100,
        barColor: "#e91e63",
        textColor: "#000",
        forceLabelInside: true
    });
}
