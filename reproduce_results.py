import sys
import os

def parse_pabulib_weighted_from_string(filetext):
    meta = {}
    projects = {}
    votes = {}             # Individual votes: voter_id -> {project_id: score}
    approvers = {}         # project_id -> list of voter_ids
    raw_votes_individuals = {} # voter_id -> {project_id: score} (Same as votes for now but mimicking JS structure)

    groups = {}            # group_id -> {group_id, weight}
    group_weights = {}     # group_id -> weight
    raw_votes_groups = {}  # group_id -> {project_id: score}

    project_ids_set = set()
    
    lines = filetext.split('\n')
    section = ""
    header = []
    encountered_sections = set()

    for line_idx, line in enumerate(lines):
        line_num = line_idx + 1
        trimmed = line.strip()
        if not trimmed:
            continue
        
        row = trimmed.split(';')
        
        # Check for section labels
        possible_section = row[0].lower()
        if possible_section in ['meta', 'projects', 'votes', 'groups', 'group_votes']:
            section = possible_section
            encountered_sections.add(section)
            header = []
            continue
        
        if not section:
            print(f"Warning: Line {line_num} outside any section: {line}")
            continue

        if not header:
            header = [col.strip() for col in row]
            continue

        if section == 'meta':
            if len(row) >= 2:
                k = row[0].strip()
                v = row[1].strip()
                meta[k] = v
        
        elif section == 'projects':
            try:
                p_id_idx = header.index('project_id')
                cost_idx = header.index('cost')
            except ValueError:
                continue

            p_id = row[p_id_idx].strip()
            if p_id in project_ids_set:
                raise ValueError(f"Duplicate project_id {p_id}")
            
            project_ids_set.add(p_id)
            
            try:
                cost = float(row[cost_idx])
            except ValueError:
                raise ValueError(f"Invalid cost for project {p_id}")

            projects[p_id] = {}
            for i, col_name in enumerate(header):
                if i < len(row):
                    projects[p_id][col_name] = row[i].strip()
            
            if 'cost' not in projects[p_id] or projects[p_id]['cost'] != str(row[cost_idx]).strip():
                 projects[p_id]['cost'] = row[cost_idx].strip() # Ensure cost is stored as string in dict if JS does

            approvers[p_id] = []

        elif section == 'votes':
            try:
                v_id_idx = header.index('voter_id')
                p_id_idx = header.index('project_id')
                score_idx = header.index('score')
            except ValueError:
                continue

            v_id = row[v_id_idx].strip()
            p_id = row[p_id_idx].strip()
            try:
                score = float(row[score_idx])
            except ValueError:
                raise ValueError(f"Invalid score on line {line_num}")

            if p_id not in project_ids_set:
                raise ValueError(f"Unknown project {p_id} in votes")

            if v_id not in votes:
                votes[v_id] = {}
            if v_id not in raw_votes_individuals:
                raw_votes_individuals[v_id] = {}
            
            raw_votes_individuals[v_id][p_id] = score
            votes[v_id][p_id] = score # mimic JS logic roughly
            approvers[p_id].append(v_id)

        elif section == 'groups':
            try:
                g_id_idx = header.index('group_id')
                w_idx = header.index('weight')
            except ValueError:
                continue

            g_id = row[g_id_idx].strip()
            if g_id in groups:
                 raise ValueError(f"Duplicate group {g_id}")
            
            try:
                w = float(row[w_idx])
            except ValueError:
                raise ValueError(f"Invalid weight for group {g_id}")
            
            groups[g_id] = {'group_id': g_id, 'weight': w}
            group_weights[g_id] = w
            raw_votes_groups[g_id] = {}

        elif section == 'group_votes':
            try:
                g_id_idx = header.index('group_id')
                p_id_idx = header.index('project_id')
                score_idx = header.index('score')
            except ValueError:
                continue

            g_id = row[g_id_idx].strip()
            p_id = row[p_id_idx].strip()
            try:
                s_val = float(row[score_idx])
            except ValueError:
                raise ValueError(f"Invalid score on line {line_num} for group vote")

            if g_id not in groups:
                 raise ValueError(f"Unknown group {g_id}")
            if p_id not in project_ids_set:
                 raise ValueError(f"Unknown project {p_id}")
            
            raw_votes_groups[g_id][p_id] = s_val

    # Post-processing to match JS structure
    # JS: rawVotesInds[i][p] = (approvers[p]||[]).includes(i)?1:0; 
    # BUT wait, the parser inside JS `parsePabulibWeightedFromString` sets:
    # rawVotesIndividuals[voterId][projectId] = score;
    # AND `equalSharesWorker.js` says:
    # if params.method === "weightedGroups":
    #    rawVotesInds = {}
    #    for i of individuals:
    #       for p of C:
    #          rawVotesInds[i][p] = (approvers[p]||[]).includes(i)?1:0;
    # 
    # WAIT! The worker RE-DERIVES `rawVotesInds` from `approvers` effectively treating them as binary approvals (1 or 0) regardless of the score in `votes` section if it's "weightedGroups".
    # Let's check lines 754-758 of methodOfEqualSharesWorker.js again.
    # Yes:
    # for(let i of individuals) {
    #     rawVotesInds[i]= {};
    #     for(let p of C) {
    #         rawVotesInds[i][p] = (approvers[p]||[]).includes(i)?1:0;
    #     }
    # }
    # So individual votes are treated as binary approvals in this weighted mode, while group votes use their scores.

    return {
        'meta': meta,
        'projects': projects,
        'votes': votes,
        'approvers': approvers,
        'groups': groups,
        'group_weights': group_weights,
        'raw_votes_groups': raw_votes_groups,
        'raw_votes_individuals': raw_votes_individuals
    }

def equal_shares_weighted_groups(
    groups,
    group_weights,
    individuals,
    projects,
    costs,
    raw_votes_groups,
    raw_votes_inds, # Expects {v_id: {p_id: score}}
    total_budget,
    group_indi_ratio,
    params
):
    # 1) Split totalBudget
    b_groups = total_budget * group_indi_ratio
    b_indiv = total_budget * (1 - group_indi_ratio)

    # 2) Distribute among groups
    sum_w = 0.0
    for g in groups:
        w = group_weights.get(g, 0)
        if w < 0: w = 0
        sum_w += w
    
    leftover_group = {}
    initial_group = {}
    if sum_w > 1e-12:
        for g in groups:
            norm = group_weights.get(g, 0) / sum_w
            share = norm * b_groups
            leftover_group[g] = share
            initial_group[g] = share
    else:
        for g in groups:
            leftover_group[g] = 0.0
            initial_group[g] = 0.0
    
    # 3) Distribute among individuals
    leftover_ind = {}
    initial_ind = {}
    if len(individuals) > 0:
        share_ind = b_indiv / len(individuals)
        for i in individuals:
            leftover_ind[i] = share_ind
            initial_ind[i] = share_ind
    
    # 4) Report structures
    report = {
        'initialGroup': initial_group,
        'initialInd': initial_ind,
        'spentByGroupOnProject': {},
        'spentByIndividualOnProject': {},
        'totalSpentPerProject': {}
    }

    def sum_raw_votes(obj):
        return sum(obj.values())

    remaining = set(projects)
    winners = []
    total_spent = 0.0

    while True:
        best_p = None
        best_support = 0.0
        tie_projects = []

        # Find project with highest total support
        for p in remaining:
            total_s = 0.0
            
            # Groups
            for g in groups:
                votes_g = raw_votes_groups.get(g, {})
                group_score_sum = sum_raw_votes(votes_g)
                if group_score_sum > 1e-12:
                    score_p = votes_g.get(p, 0)
                    if score_p > 0:
                        group_contribution = leftover_group[g] * (score_p / group_score_sum)
                        if group_contribution > 0:
                            total_s += group_contribution
            
            # Individuals
            for i in individuals:
                votes_i = raw_votes_inds.get(i, {})
                i_score_sum = sum_raw_votes(votes_i)
                if i_score_sum > 1e-12:
                    score_p = votes_i.get(p, 0)
                    if score_p > 0:
                        ind_contribution = leftover_ind[i] * (score_p / i_score_sum)
                        if ind_contribution > 0:
                            total_s += ind_contribution
            
            if total_s > best_support:
                best_support = total_s
                best_p = p
                tie_projects = [p]
            elif abs(total_s - best_support) < 1e-9:
                tie_projects.append(p)
        
        if not best_p:
            break
        
        # Tie-break
        # Logic in JS: if (tieProjects.length > 1 && params.tieBreaking) { bestP = tieProjects[0]; }
        # Default tie-breaking is just taking the first one in the loop order or however tieProjects was built. 
        # JS loop order depends on `remaining` iteration order. 
        # `remaining` is a Set. In JS set iteration is insertion order. 
        # In Python set iteration is distinct. 
        # To strictly replicate JS behavior with Sets, we need to know the insertion order into `remaining`?
        # `remaining` was initialized from `Object.keys(projects)`.
        # `projects` keys order depends on parse order.
        # Python dicts preserve insertion order (3.7+). Sets do not necessarily.
        # So I should probably sort `remaining` or convert to list to result in deterministic behavior if ties occur.
        # The JS `params.tieBreaking` logic defaults to [] which means it just picks `tieProjects[0]`.
        # To be safe, let's sort ties by ID? Or just pick first one. 
        # If I want to exactly match JS, I should use a list for `remaining` or sort it.
        # Let's sort to be deterministic in Python at least.
        if len(tie_projects) > 1:
            # If default tie breaking is empty, JS takes first. 
            # I will sort by ID to ensure stability in my script. 
            tie_projects.sort() 
            best_p = tie_projects[0]
            # Warning: This might diverge from JS if JS relies on arbitrary Set order.
        
        cost_p = costs[best_p]

        # Affordability Check
        sum_possible = 0.0
        for g in groups:
            if raw_votes_groups.get(g, {}).get(best_p, 0) > 0:
                sum_possible += leftover_group[g]
        for i in individuals:
             if raw_votes_inds.get(i, {}).get(best_p, 0) > 0:
                sum_possible += leftover_ind[i]
        
        if sum_possible < cost_p:
            remaining.remove(best_p)
            continue
        
        # Report logic
        if best_p not in report['spentByGroupOnProject']:
            report['spentByGroupOnProject'][best_p] = {}
        if best_p not in report['spentByIndividualOnProject']:
            report['spentByIndividualOnProject'][best_p] = {}
        
        # Proportional Contributions
        total_s_best = 0.0
        group_norm = {}
        ind_norm = {}

        for g in groups:
            votes_g = raw_votes_groups.get(g, {})
            group_score_sum = sum_raw_votes(votes_g)
            if group_score_sum > 1e-12:
                # Re-calculate contribution
                score_p = votes_g.get(best_p, 0)
                group_c = leftover_group[g] * (score_p / group_score_sum)
                if group_c > 0:
                    group_norm[g] = group_c
                    total_s_best += group_c
                else:
                    group_norm[g] = 0.0
            else:
                 group_norm[g] = 0.0
        
        for i in individuals:
            votes_i = raw_votes_inds.get(i, {})
            i_score_sum = sum_raw_votes(votes_i)
            if i_score_sum > 1e-12:
                score_p = votes_i.get(best_p, 0)
                i_c = leftover_ind[i] * (score_p / i_score_sum)
                if i_c > 0:
                    ind_norm[i] = i_c
                    total_s_best += i_c
                else:
                    ind_norm[i] = 0.0
            else:
                ind_norm[i] = 0.0
            
        if total_s_best < 1e-12:
             remaining.remove(best_p)
             continue
        
        if total_s_best < cost_p * 0.95:
             remaining.remove(best_p)
             continue
        
        actual_deducted = 0.0
        
        for g in groups:
            frac = group_norm[g] / total_s_best
            if frac > 0:
                deduction = frac * cost_p
                leftover_group[g] = max(0.0, leftover_group[g] - deduction)
                report['spentByGroupOnProject'][best_p][g] = deduction
                actual_deducted += deduction
            else:
                report['spentByGroupOnProject'][best_p][g] = 0.0
        
        for i in individuals:
            frac = ind_norm[i] / total_s_best
            if frac > 0:
                deduction = frac * cost_p
                leftover_ind[i] = max(0.0, leftover_ind[i] - deduction)
                report['spentByIndividualOnProject'][best_p][i] = deduction
                actual_deducted += deduction
            else:
                report['spentByIndividualOnProject'][best_p][i] = 0.0
            
        report['totalSpentPerProject'][best_p] = actual_deducted
        total_spent += actual_deducted
        
        winners.append(best_p)
        remaining.remove(best_p)
        
    return winners, report, total_spent

def main():
    data_path = 'data/kk25.pb'
    if not os.path.exists(data_path):
        print(f"Error: {data_path} not found.")
        return

    with open(data_path, 'r', encoding='utf-8') as f:
        file_text = f.read()

    # Parse
    parsed = parse_pabulib_weighted_from_string(file_text)
    
    meta = parsed['meta']
    projects = parsed['projects']
    votes = parsed['votes']
    approvers = parsed['approvers']
    groups = parsed['groups']
    group_weights = parsed['group_weights']
    raw_votes_groups = parsed['raw_votes_groups']

    # Budget & Ratio
    try:
        # User requested check with 1,680,000
        # total_budget = float(meta['budget']) 
        total_budget = 1680000.0
    except:
        total_budget = 1680000.0
    
    # Defaults in JS: groupIndiRatio = 0.5
    group_indi_ratio = 0.5

    # Prepare Costs
    costs = {}
    for p_id, p_data in projects.items():
        try:
            costs[p_id] = float(p_data['cost'])
        except:
            costs[p_id] = 0.0
    
    # Prepare Ind Votes
    # JS worker logic: 
    # rawVotesInds[i][p] = (approvers[p]||[]).includes(i)?1:0;
    # (Assuming we are in 'weightedGroups' method)
    individuals = list(votes.keys())
    project_ids = list(projects.keys())
    
    raw_votes_inds = {}
    
    # Optimize this loop?
    # Approvers map is p_id -> list of v_ids
    # We want v_id -> p_id -> 1/0
    
    # Initialize all to empty
    for i in individuals:
        raw_votes_inds[i] = {}
        for p in project_ids:
             raw_votes_inds[i][p] = 0.0

    # Fill from approvers
    for p, v_list in approvers.items():
        for v in v_list:
            if v in raw_votes_inds:
                raw_votes_inds[v][p] = 1.0

    # Calculate total cost of all projects for context
    total_project_cost = sum(costs.values())
    print(f"Total cost of ALL projects: {total_project_cost}")
    
    group_ids = list(groups.keys())

    group_ids = list(groups.keys())

    group_ids = list(groups.keys())

    # User requested budget: ~1.5M to get 43 winners (from previous search)
    # We found 1.5M is sufficient for 43 projects on updated kk25.pb
    test_budget = 1500001.0
    
    # Run Final Simulation
    winners, report, total_spent = equal_shares_weighted_groups(
        group_ids, group_weights, individuals, project_ids, costs,
        raw_votes_groups, raw_votes_inds, test_budget, group_indi_ratio, params={}
    )

    print(f"\nFinal Results for Budget {test_budget}:")
    print(f"Winners ({len(winners)}):")
    for w in winners:
        print(f" - {w} ({projects[w].get('name', 'Unknown')}) Cost: {costs[w]}")
    print(f"Total Spent: {total_spent}")
    
    # --- Generate Detailed CSV ---
    print("\nGenerating detailed CSV report...")
    
    import csv
    
    # Structure:
    # Project_ID, Project_Name, Cost, Is_Winner,
    # Voter_Type, Voter_ID, Vote_Score (Original), Contribution, 
    # Voter_Initial_Budget, Voter_Remaining_Budget
    
    output_csv = "detailed_allocation.csv"
    
    # Pre-calculate remaining budgets
    remaining_group = report['initialGroup'].copy()
    remaining_ind = report['initialInd'].copy()
    
    # (The 'leftover' in report from function return would be easier if exposed, 
    # but report only has initial. wait, the function returns 'winners', 'report', 'total_spent'.
    # Does 'report' contain current leftovers? 
    # Checking function definition:
    # return winners, report, total_spent
    # The 'leftover_group' and 'leftover_ind' variables inside the function are NOT in the returned report object.
    # But we can re-calculate remaining by subtracting all contributions from initial.
    
    # Calculate spending totals per voter
    spent_by_group = {g: 0.0 for g in groups}
    spent_by_ind = {i: 0.0 for i in individuals}
    
    for p_id in report['spentByGroupOnProject']:
        for g, amount in report['spentByGroupOnProject'][p_id].items():
            spent_by_group[g] += amount
            
    for p_id in report['spentByIndividualOnProject']:
        for i, amount in report['spentByIndividualOnProject'][p_id].items():
            spent_by_ind[i] += amount
            
    with open(output_csv, 'w', newline='', encoding='utf-8') as csvfile:
        fieldnames = [
            'Project_ID', 'Project_Name', 'Cost', 'Is_Winner',
            'Voter_Type', 'Voter_ID', 'Vote_Score', 'Contribution',
            'Voter_Initial_Budget', 'Voter_Total_Spent', 'Voter_Remaining_Budget'
        ]
        writer = csv.DictWriter(csvfile, fieldnames=fieldnames)
        writer.writeheader()
        
        # We iterate over ALL projects (winners and losers) or just winners?
        # "all the groups and individuals votes and budget contributions"
        # Contributions only exist for Winners.
        # But votes exist for all. 
        # I'll include all projects that received votes, to be "full".
        
        # Sort projects: Winners first, then others
        sorted_projects = sorted(project_ids, key=lambda x: (x not in winners, x))
        
        for p_id in sorted_projects:
            p_name = projects[p_id].get('name', 'Unknown')
            cost = costs[p_id]
            is_winner = "Yes" if p_id in winners else "No"
            
            # Groups Logic
            for g_id in groups:
                # Check if voted
                raw_score = raw_votes_groups.get(g_id, {}).get(p_id, 0)
                contribution = report.get('spentByGroupOnProject', {}).get(p_id, {}).get(g_id, 0.0)
                
                # Only write row if there was a vote OR a contribution (should imply vote)
                if raw_score > 0 or contribution > 0:
                    init_b = report['initialGroup'].get(g_id, 0.0)
                    spent = spent_by_group.get(g_id, 0.0)
                    rem_b = init_b - spent
                    
                    writer.writerow({
                        'Project_ID': p_id,
                        'Project_Name': p_name,
                        'Cost': cost,
                        'Is_Winner': is_winner,
                        'Voter_Type': 'Group',
                        'Voter_ID': g_id,
                        'Vote_Score': raw_score,
                        'Contribution': contribution,
                        'Voter_Initial_Budget': init_b,
                        'Voter_Total_Spent': spent,
                        'Voter_Remaining_Budget': rem_b
                    })

            # Individuals Logic
            for i_id in individuals:
                 # Check if voted (Original vote score!)
                 # votes dict has original scores
                 raw_score = votes.get(i_id, {}).get(p_id, 0)
                 contribution = report.get('spentByIndividualOnProject', {}).get(p_id, {}).get(i_id, 0.0)
                 
                 if raw_score > 0 or contribution > 0:
                    init_b = report['initialInd'].get(i_id, 0.0)
                    spent = spent_by_ind.get(i_id, 0.0)
                    rem_b = init_b - spent
                    
                    writer.writerow({
                        'Project_ID': p_id,
                        'Project_Name': p_name,
                        'Cost': cost,
                        'Is_Winner': is_winner,
                        'Voter_Type': 'Individual',
                        'Voter_ID': i_id,
                        'Vote_Score': raw_score,
                        'Contribution': contribution,
                        'Voter_Initial_Budget': init_b,
                        'Voter_Total_Spent': spent,
                        'Voter_Remaining_Budget': rem_b
                    })
                    
    print(f"Detailed CSV written to: {output_csv}")

if __name__ == "__main__":
    main()
